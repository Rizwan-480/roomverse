using System.Security.Cryptography;
using System.Text;

namespace Roomverse.Core.Security;

/// <summary>
/// Cryptographic helpers for anonymous sessions, room codes, invite tokens,
/// client fingerprints, and PBKDF2-SHA256 room password hashing.
/// </summary>
public static class SecurityHelpers
{
    private const int Pbkdf2Iterations = 100_000;
    private const int SaltBytes = 32;
    private const int HashBytes = 64;
    private const string RoomCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguous chars removed (0/O, 1/I)

    /// <summary>
    /// Generates a 256-bit cryptographically random session token (Base64URL).
    /// Only its SHA-256 hash is ever saved to SQL Server.
    /// </summary>
    public static string GenerateSessionToken() => GenerateBase64UrlToken(32);

    /// <summary>
    /// Generates a unique high-entropy invitation link token (Base64URL).
    /// </summary>
    public static string GenerateInviteToken() => GenerateBase64UrlToken(24);

    /// <summary>
    /// Generates a human-friendly yet strong room code such as "RV-8K4M-9P2Q".
    /// </summary>
    public static string GenerateRoomCode()
    {
        Span<byte> random = stackalloc byte[8];
        RandomNumberGenerator.Fill(random);
        Span<char> chars = stackalloc char[12];
        chars[0] = 'R';
        chars[1] = 'V';
        chars[2] = '-';
        for (int i = 0; i < 4; i++)
            chars[3 + i] = RoomCodeAlphabet[random[i] % RoomCodeAlphabet.Length];
        chars[7] = '-';
        for (int i = 0; i < 4; i++)
            chars[8 + i] = RoomCodeAlphabet[random[4 + i] % RoomCodeAlphabet.Length];
        return new string(chars);
    }

    /// <summary>
    /// Computes SHA-256 hash of a raw token string for safe storage & lookup.
    /// </summary>
    public static byte[] ComputeSha256(string value)
    {
        return SHA256.HashData(Encoding.UTF8.GetBytes(value));
    }

    /// <summary>
    /// Hashes a room password using PBKDF2-SHA256 with a fresh random 32-byte salt.
    /// </summary>
    public static (byte[] Hash, byte[] Salt) HashPassword(string password)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(SaltBytes);
        byte[] hash = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            HashBytes);
        return (hash, salt);
    }

    /// <summary>
    /// Verifies a room password using constant-time byte comparison to resist timing attacks.
    /// </summary>
    public static bool VerifyPassword(string password, byte[] expectedHash, byte[] salt)
    {
        byte[] actualHash = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            expectedHash.Length);
        return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
    }

    /// <summary>
    /// Generates a salted ephemeral TURN credential using HMAC-SHA1 (coturn REST API format).
    /// </summary>
    public static (string Username, string Credential) CreateTurnCredentials(string sharedSecret, int ttlSeconds = 3600)
    {
        long expiry = DateTimeOffset.UtcNow.ToUnixTimeSeconds() + ttlSeconds;
        string username = $"{expiry}:roomverse";
        using var hmac = new HMACSHA1(Encoding.UTF8.GetBytes(sharedSecret));
        string credential = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(username)));
        return (username, credential);
    }

    private static string GenerateBase64UrlToken(int byteCount)
    {
        byte[] bytes = RandomNumberGenerator.GetBytes(byteCount);
        return Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }
}
