/* ============================================================================
   Roomverse - 003_seed_prompts.sql
   Purpose : Idempotent seed of diverse, funny, romantic, creative, and
             challenging original prompts for Truth or Dare, Would You Rather,
             Never Have I Ever, Couple Quiz, Friendship Quiz, Trivia,
             Guess the Song, Pictionary, and Charades.
   ============================================================================ */

SET NOCOUNT ON;
GO

DECLARE @NewPrompts TABLE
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

INSERT INTO @NewPrompts (GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty)
VALUES
-- Truth or Dare (Truths — funny, romantic, creative, deep)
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
('truthordare', 'truth', N'What is the most romantic small gesture someone could ever do for you?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'What is an unpopular movie opinion you will defend forever?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'If we made a movie about your life, what would the title and genre be?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What is the weirdest midnight snack combination you secretly love?', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'truth', N'What compliment do you still remember years later?', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'truth', N'Which fictional world would you move to permanently if you could?', NULL, NULL, NULL, NULL, 'easy'),
-- Truth or Dare (Dares)
('truthordare', 'dare', N'Deliver your next sentence like a dramatic movie trailer narrator.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Show everyone the nearest random object on your desk and pitch it like an infomercial.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Speak in rhymes for the next two rounds of chat.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Give a genuine 10-second Oscar acceptance speech thanking the room.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Send a creative emoji-only story in the chat describing your day.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Hum the chorus of your favorite song while everyone tries to guess it.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Hold your best action-movie hero pose on camera for 5 seconds.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Tell a 20-second bedtime story starring the person who went right before you.', NULL, NULL, NULL, NULL, 'medium'),
('truthordare', 'dare', N'Describe your favorite movie using only three completely dramatic words.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Give every person in the room a creative superhero name in chat right now.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Do your best news-anchor impression announcing tonight''s watch party.', NULL, NULL, NULL, NULL, 'easy'),
('truthordare', 'dare', N'Compliment the person above you in the participant list like a Shakespearean poet.', NULL, NULL, NULL, NULL, 'medium'),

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
('wouldyourather', 'funny', N'Which awkward superpower would you pick?', N'Background music plays your real mood', N'Subtitles appear above your head', NULL, NULL, 'easy'),
('wouldyourather', 'romantic', N'Pick a surprise date night:', N'Candlelit rooftop picnic under stars', N'Late-night botanical garden walk', NULL, NULL, 'easy'),
('wouldyourather', 'creative', N'Would you rather live inside:', N'A cozy animated Ghibli town', N'A sleek futuristic space station', NULL, NULL, 'easy'),
('wouldyourather', 'challenging', N'For one full year, give up:', N'All music and podcasts', N'All movies and TV shows', NULL, NULL, 'hard'),
('wouldyourather', 'funny', N'Every time you sneeze:', N'Confetti bursts out of nowhere', N'A tiny trumpet fanfare plays', NULL, NULL, 'easy'),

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
('neverhaveiever', 'funny', N'Never have I ever pulled a push door with full confidence.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'funny', N'Never have I ever searched for my glasses while wearing them.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'romantic', N'Never have I ever smiled at my phone in public because of a sweet text.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'creative', N'Never have I ever practiced an Oscar speech or interview in the mirror.', NULL, NULL, NULL, NULL, 'easy'),
('neverhaveiever', 'challenging', N'Never have I ever lied about how much I liked a recommended movie.', NULL, NULL, NULL, NULL, 'medium'),

-- Couple Quiz / Compatibility
('couplequiz', 'compatibility', N'Pick the ultimate Friday night vibe:', N'Blanket fort & slow cinema', N'City lights & late-night drive', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Ideal morning ritual together:', N'Sleep in & pancake brunch', N'Early coffee walk at sunrise', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'How do you decide what to watch?', N'Pick fast and commit', N'Scroll trailers for 30 minutes', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Best love-language gesture:', N'Thoughtful handwritten note', N'Surprise planned evening', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Dream anniversary trip:', N'Lantern festival & street food', N'Northern lights glass igloo', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Favorite popcorn style:', N'Extra butter & sea salt', N'Sweet caramel & cheddar mix', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Road-trip role:', N'Driver & navigator', N'DJ & snack distributor', NULL, NULL, 'easy'),
('couplequiz', 'compatibility', N'Rainy Sunday afternoon:', N'Board games & hot cocoa', N'Cooking something brand new', NULL, NULL, 'easy'),
('couplequiz', 'romantic', N'First movie genre on a cozy date:', N'Warm feel-good rom-com', N'Sweeping sci-fi adventure', NULL, NULL, 'easy'),
('couplequiz', 'romantic', N'How do you celebrate tiny wins?', N'Big spontaneous hug & toast', N'Fancy dessert delivery', NULL, NULL, 'easy'),
('couplequiz', 'funny', N'Who is more likely to talk during the twist ending?', N'Definitely me', N'Definitely the other person', NULL, NULL, 'easy'),
('couplequiz', 'creative', N'Pick our signature couple theme song vibe:', N'Warm acoustic indie', N'Dreamy synth-pop night drive', NULL, NULL, 'easy'),

-- Friendship Quiz
('friendship', 'friendship', N'Our group chat is mostly:', N'Memes & chaotic voice notes', N'Deep late-night life talks', NULL, NULL, 'easy'),
('friendship', 'friendship', N'If our friend group goes on vacation:', N'Packed minute-by-minute itinerary', N'Zero plan, pure vibes', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Best way to cheer up a friend:', N'Funny videos & snacks', N'Quiet hangout & good music', NULL, NULL, 'easy'),
('friendship', 'friendship', N'When someone says "5 minutes away":', N'Actually means 20 minutes', N'Already standing outside', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Group game night energy:', N'Wholesome laughs & teamwork', N'Fierce friendly trash talk', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Ideal birthday surprise:', N'Secret cozy dinner', N'Wild arcade & karaoke night', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Our shared playlist would start with:', N'Throwback sing-along anthem', N'Chill lo-fi sunset beat', NULL, NULL, 'easy'),
('friendship', 'friendship', N'Late-night food run order:', N'Tacos & cold milkshakes', N'Loaded fries & hot pizza', NULL, NULL, 'easy'),

-- Trivia
('trivia', 'cinema', N'Which film won the Academy Award for Best Picture in 2020 (first non-English winner)?', NULL, NULL, N'["Parasite","1917","Joker","Once Upon a Time in Hollywood"]', 0, 'medium'),
('trivia', 'space', N'Which planet in our solar system has the longest day (slowest rotation)?', NULL, NULL, N'["Mars","Venus","Jupiter","Mercury"]', 1, 'medium'),
('trivia', 'tech', N'What does the "RTC" in WebRTC stand for?', NULL, NULL, N'["Remote Transfer Channel","Real-Time Communication","Rapid Transport Control","Relay Transmission Core"]', 1, 'easy'),
('trivia', 'music', N'How many keys are on a standard full-size acoustic piano?', NULL, NULL, N'["76","84","88","92"]', 2, 'easy'),
('trivia', 'geography', N'Which city is famously located across two continents separated by the Bosphorus Strait?', NULL, NULL, N'["Cairo","Istanbul","Athens","Lisbon"]', 1, 'easy'),
('trivia', 'science', N'What phenomenon causes the sky to look warm orange and red during sunset?', NULL, NULL, N'["Doppler shift","Rayleigh scattering","Thermal lensing","Refraction inversion"]', 1, 'medium'),
('trivia', 'cinema', N'In Studio Ghibli''s "Spirited Away", what is the main character''s real name?', NULL, NULL, N'["Chihiro","Mei","Satsuki","Kiki"]', 0, 'easy'),
('trivia', 'general', N'How many cards are in a standard official UNO deck?', NULL, NULL, N'["96","100","108","112"]', 2, 'easy'),
('trivia', 'space', N'Approximately how long does sunlight take to travel from the Sun to Earth?', NULL, NULL, N'["2 minutes 10 seconds","8 minutes 20 seconds","15 minutes","22 minutes 40 seconds"]', 1, 'easy'),
('trivia', 'science', N'Which element has the chemical symbol "Au"?', NULL, NULL, N'["Silver","Argon","Gold","Aluminum"]', 2, 'easy'),
('trivia', 'geography', N'Which country is home to the world''s largest number of natural lakes?', NULL, NULL, N'["Finland","Norway","Canada","Russia"]', 2, 'medium'),
('trivia', 'cinema', N'Which director created "Inception", "Interstellar", and "Dunkirk"?', NULL, NULL, N'["Denis Villeneuve","Christopher Nolan","David Fincher","Ridley Scott"]', 1, 'easy'),
('trivia', 'science', N'What is the hardest naturally occurring mineral on Earth?', NULL, NULL, N'["Quartz","Corundum","Diamond","Topaz"]', 2, 'easy'),
('trivia', 'history', N'Which ancient wonder stood in the harbor of Alexandria, Egypt?', NULL, NULL, N'["Colossus","Lighthouse","Hanging Gardens","Temple of Artemis"]', 1, 'medium'),
('trivia', 'cinema', N'Which animated movie features the song "Remember Me"?', NULL, NULL, N'["Encanto","Coco","Soul","Up"]', 1, 'easy'),
('trivia', 'space', N'Which moon of Saturn is famous for its thick atmosphere and liquid methane lakes?', NULL, NULL, N'["Europa","Titan","Ganymede","Enceladus"]', 1, 'hard'),
('trivia', 'music', N'In music notation, what does the Italian term "forte" indicate?', NULL, NULL, N'["Softly","Loudly","Gradually slower","Very fast"]', 1, 'easy'),
('trivia', 'geography', N'What is the smallest independent country in the world by area?', NULL, NULL, N'["Monaco","San Marino","Vatican City","Liechtenstein"]', 2, 'easy'),

-- Guess the Song (original clue & genre-based trivia — zero copyrighted lyrics)
('song', 'music', N'2020 synth-pop smash inspired by 1980s nighttime driving, performed by The Weeknd:', NULL, NULL, N'["Starboy","Blinding Lights","Save Your Tears","After Hours"]', 1, 'easy'),
('song', 'music', N'Classic Queen anthem famous for blending ballad, operatic section, and hard rock:', NULL, NULL, N'["We Will Rock You","Don''t Stop Me Now","Bohemian Rhapsody","Radio Ga Ga"]', 2, 'easy'),
('song', 'music', N'Daft Punk''s disco-funk hit featuring Pharrell Williams and Nile Rodgers (2013):', NULL, NULL, N'["One More Time","Get Lucky","Instant Crush","Digital Love"]', 1, 'easy'),
('song', 'music', N'Michael Jackson''s 1983 pop classic famous for its glowing sidewalk tiles video:', NULL, NULL, N'["Beat It","Thriller","Billie Jean","Bad"]', 2, 'easy'),
('song', 'music', N'Harry Styles'' upbeat 2022 global #1 single opening with a warm synth riff:', NULL, NULL, N'["Watermelon Sugar","As It Was","Adore You","Golden"]', 1, 'easy'),
('song', 'music', N'Adele''s soaring 2015 comeback piano ballad with a dramatic single-word greeting title:', NULL, NULL, N'["Someone Like You","Easy On Me","Hello","Rolling in the Deep"]', 2, 'easy'),
('song', 'music', N'Coldplay''s glowing arena anthem released in 2000 named after a primary color:', NULL, NULL, N'["Clocks","Fix You","Yellow","The Scientist"]', 2, 'easy'),
('song', 'music', N'Bruno Mars & Mark Ronson''s retro funk chart-topper released in late 2014:', NULL, NULL, N'["24K Magic","Uptown Funk","Treasure","Locked Out of Heaven"]', 1, 'easy'),
('song', 'music', N'Hans Zimmer''s hypnotic spinning-top movie score from Christopher Nolan''s dream heist film:', NULL, NULL, N'["Cornfield Chase","Time","Chevaliers de Sangreal","Dream Is Collapsing"]', 1, 'medium'),
('song', 'music', N'A-ha''s 1985 synth-pop classic iconic for its hand-drawn pencil-sketch music video:', NULL, NULL, N'["Everybody Wants to Rule the World","Take On Me","Blue Monday","Sweet Dreams"]', 1, 'easy'),
('song', 'music', N'Fleetwood Mac''s misty 1977 hit from "Rumours" that went viral again on TikTok in 2020:', NULL, NULL, N'["The Chain","Dreams","Landslide","Rhiannon"]', 1, 'medium'),
('song', 'music', N'Billie Eilish''s Grammy-sweeping 2019 hit anchored by a playful minimal bassline:', NULL, NULL, N'["Ocean Eyes","bad guy","lovely","Happier Than Ever"]', 1, 'easy'),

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
('pictionary', 'word', N'headphones', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'camera', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'hot air balloon', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'compass', NULL, NULL, NULL, NULL, 'medium'),
('pictionary', 'word', N'rollercoaster', NULL, NULL, NULL, NULL, 'hard'),
('pictionary', 'word', N'snowflake', NULL, NULL, NULL, NULL, 'easy'),
('pictionary', 'word', N'cassette tape', NULL, NULL, NULL, NULL, 'medium'),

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
('charades', 'prompt', N'Riding a roller coaster in the front seat', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Stepping on a LEGO brick barefoot', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Cooking pancakes and flipping one onto the ceiling', NULL, NULL, NULL, NULL, 'medium'),
('charades', 'prompt', N'Pretending to be a DJ at a silent disco', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Searching for your phone while holding it in your hand', NULL, NULL, NULL, NULL, 'easy'),
('charades', 'prompt', N'Walking a tiny dog that thinks it is a lion', NULL, NULL, NULL, NULL, 'medium');

INSERT INTO dbo.GamePrompts (GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty)
SELECT n.GameType, n.Category, n.PromptText, n.OptionAText, n.OptionBText, n.ChoicesJson, n.CorrectAnswerIndex, n.Difficulty
FROM @NewPrompts n
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.GamePrompts existing
    WHERE existing.GameType = n.GameType AND existing.PromptText = n.PromptText
);
GO
