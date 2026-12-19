using Microsoft.Data.SqlClient;

namespace Roomverse.Data;

/// <summary>
/// Creates open ADO.NET SqlConnection instances from the configured connection string.
/// Using a lightweight factory keeps repositories easy to read, test, and pool safely.
/// </summary>
public interface ISqlConnectionFactory
{
    Task<SqlConnection> CreateOpenConnectionAsync(CancellationToken ct = default);
}

public sealed class SqlConnectionFactory : ISqlConnectionFactory
{
    private readonly string _connectionString;

    public SqlConnectionFactory(string connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new ArgumentException("SQL Server connection string must be configured.", nameof(connectionString));
        _connectionString = connectionString;
    }

    public async Task<SqlConnection> CreateOpenConnectionAsync(CancellationToken ct = default)
    {
        var conn = new SqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        return conn;
    }
}
