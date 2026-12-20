/* ============================================================================
   Roomverse - 004_expand_prompts.sql
   Purpose : Adds a large wave of unique, funny, romantic, creative, and
             challenging prompts across all games, categories & difficulties.
             Idempotent — safe to re-run anytime.
   ============================================================================ */

SET NOCOUNT ON;
GO

DECLARE @Extra TABLE
(
    GameType           VARCHAR(32),
    Category           VARCHAR(32),
    PromptText         NVARCHAR(400),
    OptionAText        NVARCHAR(180),
    OptionBText        NVARCHAR(180),
    ChoicesJson        NVARCHAR(MAX),
    CorrectAnswerIndex INT,
    Difficulty         VARCHAR(16)
);

INSERT INTO @Extra (GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty)
VALUES
-- Truth or Dare: Extra Truths
('truthordare', 'truth', N'What is the funniest thing you have ever googled at 2 AM?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'Which movie character do you secretly relate to a little too much?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is a tiny everyday luxury that makes your day instantly better?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is the boldest thing you have ever done to make someone smile?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'What is a song you know every single word to, even though it surprises people?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'If you had to give a 10-minute TED Talk with zero prep, what topic would you nail?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'What is the most memorable compliment you have given someone recently?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is one childhood dream you would still love to try for a day?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is the most dramatic overreaction you have ever had over something tiny?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'What is the most romantic place you can imagine sharing a quiet conversation?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'What is a hard lesson that actually made you much happier later?', NULL, NULL, NULL, NULL, 'hard'),
('truthordare', 'truth', N'Who in this room would survive the longest in a zombie movie, and why?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is the worst advice you ever actually followed?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'If you could swap lives with any fictional detective or hero for a weekend, who?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is one tradition you want to start with your favorite people?', NULL, NULL, NULL, NULL, 'medium'),

-- Truth or Dare: Extra Dares
('truthordare', 'dare', N'Do your best slow-motion replay of catching a flying piece of popcorn.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Invent a 10-second jingle for Roomverse right now!', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Send a dramatic haiku about snacks in the room chat.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Speak like a royal monarch giving decrees for the next round.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Share the last wholesome photo or memory story from your week.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Name 5 yellow things in your room in under 10 seconds!', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Give a heartfelt two-sentence roast-then-toast to the host.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Narrate what the person next to you in the call list is doing like a nature documentary.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Act out your morning alarm routine using only facial expressions for 8 seconds.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Make up a brand-new movie plot combining the last two objects you touched.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Keep a straight face while everyone else tries to make you laugh for 15 seconds!', NULL, NULL, NULL, NULL, 'hard'),
('truthordare', 'dare', N'Whisper a secret fake rumor about yourself as if it is breaking news.', NULL, NULL, NULL, NULL, 'easy'),

-- Would You Rather: Extra
('wouldyourather', 'romantic', N'Pick a rainy evening together:', N'Slow dancing in the kitchen', N'Reading out loud by candlelight', NULL, NULL, 'easy'),
('wouldyourather', 'romantic', N'Dream spontaneous gesture:', N'Surprise midnight ice cream drive', N'Handwritten playlist & letter', NULL, NULL, 'easy'),
('wouldyourather', 'funny', N'Which voice replaces your internal monologue?', N'Overly excited sports commentator', N'Calm British nature narrator', NULL, NULL, 'easy'),
('wouldyourather', 'funny', N'Every time you enter a room:', N'Fog machine puffs behind you', N'A single dramatic spotlight follows you', NULL, NULL, 'easy'),
('wouldyourather', 'creative', N'Would you rather discover:', N'A hidden portal in your closet', N'A message in a bottle from 2126', NULL, NULL, 'medium'),
('wouldyourather', 'creative', N'Build your dream treehouse with:', N'A rooftop telescope & hammock', N'A built-in mini movie projector', NULL, NULL, 'easy'),
('wouldyourather', 'challenging', N'For a month, only communicate by:', N'Drawing quick doodles', N'Short poetic rhymes', NULL, NULL, 'hard'),
('wouldyourather', 'challenging', N'Pick one global superpower:', N'Instant teleportation (once a day)', N'Time freeze (15 minutes a day)', NULL, NULL, 'medium'),
('wouldyourather', 'general', N'Favorite festival experience:', N'Floating sky lantern night', N'Open-air summer film festival', NULL, NULL, 'easy'),
('wouldyourather', 'funny', N'Would you rather accidentally wear:', N'Two totally different shoes all day', N'Your shirt backwards on a video call', NULL, NULL, 'easy'),

-- Never Have I Ever: Extra
('neverhaveiever', 'funny', N'Never have I ever laughed so hard that water came out of my nose.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'funny', N'Never have I ever tried to catch my phone falling and kicked it across the room instead.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'funny', N'Never have I ever said "you too" when a waiter told me to enjoy my meal.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'romantic', N'Never have I ever stayed on a call way too late just to hear the other person breathe or laugh.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'romantic', N'Never have I ever re-read old favorite chats just because they made me smile.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'creative', N'Never have I ever reimagined an ending to a movie because I disliked the real one.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'creative', N'Never have I ever made up an entire fake music video in my head while riding in a car.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'challenging', N'Never have I ever started a 500-page book and finished it in a single weekend.', NULL, NULL, NULL, NULL, 'medium'),
('neverhaveiever', 'challenging', N'Never have I ever cooked a meal completely without a recipe and hoped for the best.', NULL, NULL, NULL, NULL, 'medium'),
('neverhaveiever', 'general', N'Never have I ever paused a movie just to debate what the characters should do.', NULL, NULL, NULL, NULL, 'easy'),

-- Couple Quiz: Extra
('couplequiz', 'romantic', N'Best weekend morning surprise:', N'Breakfast in bed with coffee', N'Surprise walk to a bakery', NULL, NULL, 'easy'),
('couplequiz', 'romantic', N'Ideal cozy anniversary gift:', N'Custom photo scrapbook', N'Weekend mystery getaway', NULL, NULL, 'medium'),
('couplequiz', 'funny', N'Who takes longer to pick a restaurant?', N'Me, 100%', N'Definitely my partner/friend', NULL, NULL, 'easy'),
('couplequiz', 'funny', N'Who steals the blanket first?', N'Guilty as charged', N'The other person', NULL, NULL, 'easy'),
('couplequiz', 'creative', N'If we opened a cozy cafe together, what is the theme?', N'Midnight vinyl & desserts', N'Bookstore & spiced lattes', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Vacation energy:', N'Museums, cafes & slow mornings', N'Hikes, markets & non-stop adventure', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Movie night seat preference:', N'Front row full immersion', N'Back row cozy corner', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Dessert order:', N'Share one giant plate', N'Order two completely different ones', NULL, NULL, 'easy'),

-- Friendship Quiz: Extra
('friendship', 'funny', N'Who is most likely to forget why they walked into a room?', N'Me immediately', N'Someone else in this call', NULL, NULL, 'easy'),
('friendship', 'funny', N'When a hilarious memory gets brought up:', N'Everyone laughs before the punchline', N'Someone completely denies it happened', NULL, NULL, 'easy'),
('friendship', 'creative', N'If we won a tiny island, we would build:', N'A giant outdoor movie screen', N'A chaos go-kart track', NULL, NULL, 'easy'),
('friendship', 'creative', N'Our squad sitcom title would be:', N'Zero Sleep, Good Vibes', N'Running 10 Minutes Late', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Who plans the actual hangout date?', N'The organizer of the group', N'Spontaneous "free right now?" text', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Best group celebration:', N'Late-night rooftop hangout', N'Epic game tournament marathon', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Favorite snack to split during games:', N'Loaded nachos & salsa', N'Sweet & salty popcorn bowls', NULL, NULL, 'easy'),

-- Trivia: Extra
('trivia', 'cinema', N'Which movie features the iconic quote: "Here''s looking at you, kid"?', NULL, NULL, N'["Casablanca","Gone with the Wind","Roman Holiday","Sunset Boulevard"]', 0, 'medium'),
('trivia', 'cinema', N'What is the highest-grossing animated film studio known for Pixar''s first feature in 1995?', NULL, NULL, N'["A Bug''s Life","Toy Story","Monsters, Inc.","Finding Nemo"]', 1, 'easy'),
('trivia', 'space', N'What is the name of the galaxy that contains our Solar System?', NULL, NULL, N'["Andromeda","Milky Way","Sombrero","Whirlpool"]', 1, 'easy'),
('trivia', 'space', N'Which planet is famously tilted sideways so it rolls around the Sun?', NULL, NULL, N'["Neptune","Uranus","Saturn","Mars"]', 1, 'medium'),
('trivia', 'science', N'Which gas makes up roughly 78% of Earth''s atmosphere?', NULL, NULL, N'["Oxygen","Nitrogen","Carbon Dioxide","Argon"]', 1, 'easy'),
('trivia', 'science', N'What part of the human brain is primarily responsible for balance and coordination?', NULL, NULL, N'["Cerebellum","Amygdala","Hippocampus","Thalamus"]', 0, 'hard'),
('trivia', 'geography', N'Which desert is the largest hot desert on Earth?', NULL, NULL, N'["Gobi","Kalahari","Sahara","Arabian"]', 2, 'easy'),
('trivia', 'geography', N'Mount Kilimanjaro is located in which country?', NULL, NULL, N'["Kenya","Tanzania","Ethiopia","Uganda"]', 1, 'medium'),
('trivia', 'history', N'In what year did the first human walk on the Moon?', NULL, NULL, N'["1965","1967","1969","1971"]', 2, 'easy'),
('trivia', 'tech', N'What does "HTTP" stand for?', NULL, NULL, N'["HyperText Transfer Protocol","High Traffic Transport Pipe","Hyperlink Terminal Text Path","Host Transfer Text Protocol"]', 0, 'easy'),
('trivia', 'music', N'How many strings does a standard classical acoustic guitar have?', NULL, NULL, N'["4","5","6","7"]', 2, 'easy'),
('trivia', 'general', N'Which animal is known for having three hearts and blue blood?', NULL, NULL, N'["Octopus","Dolphin","Seahorse","Stingray"]', 0, 'medium'),

-- Guess the Song: Extra
('song', 'music', N'Ed Sheeran''s 2017 tropical-pop smash featuring a marimba groove and "body" theme:', NULL, NULL, N'["Thinking Out Loud","Shape of You","Perfect","Shivers"]', 1, 'easy'),
('song', 'music', N'Taylor Swift''s 2014 upbeat pop anthem about brushing off critics:', NULL, NULL, N'["Blank Space","Shake It Off","Style","Cruel Summer"]', 1, 'easy'),
('song', 'music', N'Dua Lipa''s 2020 disco-revival track celebrating midnight dancing under neon lights:', NULL, NULL, N'["New Rules","Levitating","Don''t Start Now","Physical"]', 1, 'easy'),
('song', 'music', N'Oasis''s iconic 1995 Britpop acoustic anthem often joked about at campfires:', NULL, NULL, N'["Champagne Supernova","Wonderwall","Live Forever","Supersonic"]', 1, 'easy'),
('song', 'music', N'Toto''s 1982 soft-rock classic famous for its synth brass melody and a continent title:', NULL, NULL, N'["Rosanna","Africa","Hold the Line","Georgy Porgy"]', 1, 'easy'),
('song', 'music', N'Post Malone & Swae Lee''s bright hit from "Spider-Man: Into the Spider-Verse":', NULL, NULL, N'["Circles","Sunflower","Better Now","Wow."]', 1, 'easy'),
('song', 'music', N'Lady Gaga & Bradley Cooper''s Academy Award-winning duet from "A Star Is Born":', NULL, NULL, N'["Bad Romance","Shallow","Million Reasons","Poker Face"]', 1, 'easy'),
('song', 'music', N'Journey''s towering 1981 rock ballad that has become a universal karaoke closer:', NULL, NULL, N'["Separate Ways","Don''t Stop Believin''","Faithfully","Open Arms"]', 1, 'easy'),

-- Pictionary: Extra
('pictionary', 'word', N'sandcastle', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'ferris wheel', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'submarine', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'boomerang', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'paper plane', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'jellyfish', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'treehouse', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'parachute', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'hourglass', NULL, NULL, NULL, NULL, 'hard'),
('pictionary', 'word', N'chandelier', NULL, NULL, NULL, NULL, 'hard'),

-- Charades: Extra
('charades', 'prompt', N'Trying to fold a fitted bedsheet neatly', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Walking across a super slippery icy sidewalk', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Making popcorn when the microwave starts popping fast', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Attempting to parallel park a giant bus', NULL, NULL, NULL, NULL, 'medium'),
('charades', 'prompt', N'Being a cat slowly knocking a cup off a table', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Trying to read tiny print without glasses', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Filming a dramatic cooking show with invisible food', NULL, NULL, NULL, NULL, 'medium'),
('charades', 'prompt', N'Fighting an invisible umbrella in a windstorm', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Dodging imaginary lasers in a spy museum', NULL, NULL, NULL, NULL, 'medium'),
('charades', 'prompt', N'Trying to stay awake during a super boring meeting', NULL, NULL, NULL, NULL, 'easy');

INSERT INTO dbo.GamePrompts (GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty)
SELECT e.GameType, e.Category, e.PromptText, e.OptionAText, e.OptionBText, e.ChoicesJson, e.CorrectAnswerIndex, e.Difficulty
FROM @Extra e
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.GamePrompts existing
    WHERE existing.GameType = e.GameType AND existing.PromptText = e.PromptText
);
GO
