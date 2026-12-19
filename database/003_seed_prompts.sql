/* ============================================================================
   Roomverse - 003_seed_prompts.sql
   Purpose : Idempotent seed of original, tasteful prompts for Truth or Dare,
             Would You Rather, Never Have I Ever, Couple Quiz, Trivia,
             Pictionary, Charades, and Date-Night Activities.
   ============================================================================ */

SET NOCOUNT ON;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.GamePrompts)
BEGIN
    INSERT INTO dbo.GamePrompts (GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty)
    VALUES
    -- Truth or Dare (Truths)
    ('truthordare', 'truth', N'What is the most spontaneous thing you have ever done that turned out amazing?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'Which movie scene always makes you emotional, no matter how many times you watch it?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'What is a tiny habit of yours that almost nobody notices?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'What song instantly transports you back to a favorite memory?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'If you could relive one single day from the last year, which one would it be?', NULL, NULL, NULL, NULL, 'medium'),
    ('truthordare', 'truth', N'What is the funniest misunderstanding you have ever been part of?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'What was your very first impression of the host?', NULL, NULL, NULL, NULL, 'medium'),
    ('truthordare', 'truth', N'What is one dream destination at the very top of your bucket list?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'What is a wholesome secret talent you wish more people knew about?', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'truth', N'When was the last time you laughed so hard you could barely breathe?', NULL, NULL, NULL, NULL, 'easy'),
    -- Truth or Dare (Dares)
    ('truthordare', 'dare', N'Deliver your next sentence like a dramatic movie trailer narrator.', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'dare', N'Show everyone the nearest random object on your desk and pitch it like an infomercial.', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'dare', N'Speak in rhymes for the next two rounds of chat!', NULL, NULL, NULL, NULL, 'medium'),
    ('truthordare', 'dare', N'Give a genuine 10-second Oscar acceptance speech thanking the room.', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'dare', N'Send a creative emoji-only story in the chat describing your day.', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'dare', N'Hum the chorus of your favorite song while everyone tries to guess it.', NULL, NULL, NULL, NULL, 'medium'),
    ('truthordare', 'dare', N'Change your camera expression to your best "action movie hero" pose for 5 seconds.', NULL, NULL, NULL, NULL, 'easy'),
    ('truthordare', 'dare', N'Tell a 20-second bedtime story starring the person who went right before you.', NULL, NULL, NULL, NULL, 'medium'),

    -- Would You Rather
    ('wouldyourather', 'general', N'Choose your ideal weekend escape:', N'Cozy cabin in snowy mountains', N'Sunlit beach house with ocean breeze', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Pick a movie superpower:', N'Pause time whenever you want', N'Rewind any 10 minutes of your day', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Night-in preference:', N'Home-cooked dinner & classic cinema', N'Takeout marathon & retro arcade games', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Music for the rest of your life:', N'Only 1980s–1990s classics', N'Only brand-new releases', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Would you rather always travel by:', N'Scenic overnight train', N'Spontaneous road trip', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Pick a dream home feature:', N'Private rooftop stargazing theatre', N'Secret library behind a bookshelf', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Food dilemma:', N'Unlimited breakfast for dinner', N'Midnight dessert buffet forever', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Weather mood:', N'Crisp autumn evening with rain', N'Warm golden-hour summer breeze', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Instant mastery:', N'Play every musical instrument', N'Speak every language fluently', NULL, NULL, 'easy'),
    ('wouldyourather', 'general', N'Watch party rule:', N'Only trilogies in one sitting', N'Only twist-ending thrillers', NULL, NULL, 'easy'),

    -- Never Have I Ever
    ('neverhaveiever', 'general', N'Never have I ever cried during an animated movie.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever stayed up past 3 AM binge-watching a series.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever accidentally waved back at someone waving behind me.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever rewatched the same comfort show more than three times.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever sung dramatically in the shower like it was a sold-out concert.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever eaten popcorn before the movie previews even started.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever fallen asleep halfway through a movie night and claimed I saw it all.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever laughed at a joke I did not actually understand.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever sent a text to the wrong person and panicked immediately.', NULL, NULL, NULL, NULL, 'easy'),
    ('neverhaveiever', 'general', N'Never have I ever bought snacks for a trip and eaten them all before leaving.', NULL, NULL, NULL, NULL, 'easy'),

    -- Couple Quiz / Compatibility
    ('couplequiz', 'compatibility', N'Pick the ultimate Friday night vibe:', N'Blanket fort & slow cinema', N'City lights & late-night drive', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Ideal morning ritual together:', N'Sleep in & pancake brunch', N'Early coffee walk at sunrise', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'How do you decide what to watch?', N'Pick fast and commit', N'Scroll trailers for 30 minutes', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Best love-language gesture:', N'Thoughtful handwritten note', N'Surprise planned evening', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Dream anniversary trip:', N'Lantern festival & street food', N'Northern lights glass igloo', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Favorite popcorn style:', N'Extra butter & sea salt', N'Sweet caramel & cheddar mix', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Road-trip role:', N'Driver & navigator', N'DJ & snack distributor', NULL, NULL, 'easy'),
    ('couplequiz', 'compatibility', N'Rainy Sunday afternoon:', N'Board games & hot cocoa', N'Cooking something brand new', NULL, NULL, 'easy'),

    -- Trivia
    ('trivia', 'cinema', N'Which film won the Academy Award for Best Picture in 2020 (first non-English winner)?', NULL, NULL, N'["Parasite","1917","Joker","Once Upon a Time in Hollywood"]', 0, 'medium'),
    ('trivia', 'space', N'Which planet in our solar system has the longest day (slowest rotation)?', NULL, NULL, N'["Mars","Venus","Jupiter","Mercury"]', 1, 'medium'),
    ('trivia', 'tech', N'What does the "RTC" in WebRTC stand for?', NULL, NULL, N'["Remote Transfer Channel","Real-Time Communication","Rapid Transport Control","Relay Transmission Core"]', 1, 'easy'),
    ('trivia', 'music', N'How many keys are on a standard full-size acoustic piano?', NULL, NULL, N'["76","84","88","92"]', 2, 'easy'),
    ('trivia', 'geography', N'Which city is famously located across two continents separated by the Bosphorus Strait?', NULL, NULL, N'["Cairo","Istanbul","Athens","Lisbon"]', 1, 'easy'),
    ('trivia', 'science', N'What phenomenon causes the sky to look warm orange and red during sunset?', NULL, NULL, N'["Doppler shift","Rayleigh scattering","Thermal lensing","Refraction inversion"]', 1, 'medium'),
    ('trivia', 'cinema', N'In Studio Ghibli''s "Spirited Away", what is the main character''s real name?', NULL, NULL, N'["Chihiro","Mei","Satsuki","Kiki"]', 0, 'easy'),
    ('trivia', 'general', N'Which card game uses the phrase "UNO" when a player has only one card left?', NULL, NULL, N'["Bridge","Hearts","UNO","Rummy"]', 2, 'easy'),
    ('trivia', 'space', N'Approximately how long does sunlight take to travel from the Sun to Earth?', NULL, NULL, N'["2 minutes 10 seconds","8 minutes 20 seconds","15 minutes","22 minutes 40 seconds"]', 1, 'easy'),
    ('trivia', 'science', N'Which element has the chemical symbol "Au"?', NULL, NULL, N'["Silver","Argon","Gold","Aluminum"]', 2, 'easy'),
    ('trivia', 'geography', N'Which country is home to the world''s largest number of natural lakes?', NULL, NULL, N'["Finland","Norway","Canada","Russia"]', 2, 'medium'),
    ('trivia', 'cinema', N'Which director created "Inception", "Interstellar", and "Dunkirk"?', NULL, NULL, N'["Denis Villeneuve","Christopher Nolan","David Fincher","Ridley Scott"]', 1, 'easy'),

    -- Pictionary Words
    ('pictionary', 'word', N'popcorn', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'lighthouse', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'astronaut', NULL, NULL, NULL, NULL, 'medium'),
    ('pictionary', 'word', N'fireplace', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'telescope', NULL, NULL, NULL, NULL, 'medium'),
    ('pictionary', 'word', N'headphones', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'umbrella', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'pineapple', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'sailboat', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'projector', NULL, NULL, NULL, NULL, 'medium'),
    ('pictionary', 'word', N'rainbow', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'campfire', NULL, NULL, NULL, NULL, 'easy'),
    ('pictionary', 'word', N'volcano', NULL, NULL, NULL, NULL, 'medium'),
    ('pictionary', 'word', N'bicycle', NULL, NULL, NULL, NULL, 'easy'),

    -- Charades Prompts
    ('charades', 'prompt', N'Eating melting ice cream in the wind', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Trying to sneak a snack at 2 AM', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Walking on the Moon in slow motion', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Opening a very stubborn pickle jar', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Watching a scary movie through your fingers', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Conducting a dramatic symphony orchestra', NULL, NULL, NULL, NULL, 'medium'),
    ('charades', 'prompt', N'Trying to catch a buzzing mosquito', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Building a house of cards during an earthquake', NULL, NULL, NULL, NULL, 'medium'),
    ('charades', 'prompt', N'Taking the perfect sunset selfie', NULL, NULL, NULL, NULL, 'easy'),
    ('charades', 'prompt', N'Riding a roller coaster in the front seat', NULL, NULL, NULL, NULL, 'easy');
END
GO
