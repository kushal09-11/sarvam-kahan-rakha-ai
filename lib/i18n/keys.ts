/**
 * Every sentence the app can show, in English. The other languages are in the JSON files beside this one, with the same keys.
 * {date} {dateY} are dates, {item} {place} {bill} are household words, {who} is a name, {n} is a number. A capital, as in {Item}, starts a sentence.
 */
export const KEYS = [
  // First screen
  'Ask your home where things are.', 'Say where you kept it once. Anyone in the family can ask later, in their own language, and see the exact spot.',
  'Try a sample home', 'Start my home', 'Join my family', 'Home name', 'Your name', 'Your language', 'Family PIN', '4 to 6 digits. Family uses it to join.',
  'Safety word', 'Two words you can say aloud. It opens locked things.', 'A colour and an animal', 'Backup code', '6 digits, optional. For a sore throat or a noisy room.',
  'Write the safety word on paper. It is stored scrambled, so nobody can read it back to you.', 'Start', 'Home code', 'The owner can see it in the app.', 'Leave empty to join as a guest.', 'Join',
  // The story below it
  'One person knows where everything is.', 'When they are asleep or travelling, everyone else opens every drawer.', 'Say it once, as you put it away.', '“The insurance card is in the blue file.” One sentence, not a weekend of sorting.', 'Anyone can ask, in any of 11 languages.', 'Tap one to see where it is.',
  'Private things stay locked.', 'They open only with a phone you approved and your safety word.', 'It remembers dates and borrowers too.', 'Ask who has the drill, or when the next bill is due.', 'Ahh, I forgot to give it back!', 'Start with one thing today.', 'Say where your insurance card is kept. Add the rest as you put things away.',
  // Main screen
  'Opening…', 'Try again', 'This is a sample home, and only you can see your copy. Ask for the insurance card. The safety word is {word}.', 'You said: {text}',
  'Listening. Tap to stop.', 'Looking…', 'What are you looking for?', 'Tap and ask, or say where you kept something', '{Place}, with {item} marked', 'Photo from {date}',
  'Unlock', 'Play again', 'Saving…', 'Not here anymore', 'It is back in its place', 'It came back', 'Delete', 'Yes, delete the {item}', 'Where is the torch?', 'Type instead', 'Ask',
  'Voice is off until a Sarvam key is added. Typing works in Hindi and English.', 'Lock again now', 'Not locked yet.', 'Leave the sample home', 'Leave this home on this phone',
  'See the whole home', 'Places', 'Add a photo', 'Photo is locked', 'No photo', 'Take a photo of an almirah or shelf, then tap where each thing is kept.',
  'Everything saved', 'Locked', 'With {who}', 'Not in its place', 'The connection is slow. Still trying…', 'Close', 'Speak', 'Stop', 'Stop recording', 'Save',
  // Who has it?
  'Who has it?', 'Lend something', '{Who} has the {item}', 'Due {date}', 'Was due {date}', 'Since {date}', 'Nothing is lent out. Tap “Lend something”, or say “I gave the drill to Sharma ji”.',
  'What did you give?', 'Who took it?', 'When did they take it?', 'When will it come back?', '(optional)', 'Drill', 'Sharma ji',
  // Unlocking
  'Unlock for 5 minutes', 'Safety word or 6-digit code', 'Say it', 'Five wrong tries lock it for 15 minutes and tell the owner.', '“Say it” sends your voice to Sarvam to be written down. Typing keeps the word in this app.',
  // Places
  'Add a place', 'The photo you took', 'Take it again', 'Take a photo', 'Keep faces, cash and papers with numbers out of the photo. Its hidden location data is removed.', 'Name of the place', 'Bedroom almirah', 'Save place',
  'Tap the spot where it is kept', 'This place has no photo yet.', 'Save these?', 'The AI can be wrong. Check each one, then tap its spot in the photo.', 'Tap the {item} in the photo, then save.', 'Yes', 'No',
  'Nothing new to suggest. Tap a spot and name it yourself.', 'What is kept here?', 'Tap the photo where something is kept, then name it', 'Passport', 'Item name', 'Exact spot', 'Blue file, top shelf', 'Save item',
  'This place is private, so its photo and what you type here are never sent to AI.', 'Find things in this photo', 'Remove', 'Take a new photo', 'New photo saved. Check that each label is still on the right spot.', 'Yes, delete this photo and place', 'Delete place',
  'Who can see it?', 'Everyone in the home, guests too', 'Family only', 'Locked. Needs the safety word', 'The owner has to approve this phone before it can lock things.',
  // Family
  'Family', 'Owner', 'Guest', 'Can unlock with the safety word', 'Cannot open locked things', 'Stop unlocking', 'Allow unlocking', 'Yes, remove {who}', 'Recent activity',
  'You opened the locked things.', '{who} opened the locked things.', '5 wrong safety words from {who}\'s phone. Locked for 15 minutes.', 'Someone calling themselves {who} entered the wrong family PIN 5 times.', '{who} joined as family.', '{who} joined as a guest.',
  // Bills
  'Bills and recharges', 'Add a bill', 'Late by {n} day', 'Late by {n} days', 'Due today', 'Due {dateY}', 'every day', 'every month', 'every year', 'every {n} days', 'every {n} months', 'every {n} years', 'Done today', 'Done', 'Done: {bill}',
  'No bills to show.', 'No bills yet. Say “Jio recharge ends on 14 January”.', 'Once', 'Every 28 days', 'Every 84 days', 'Every month', 'Every year', 'My own number of days', 'Number of days', 'Repeats', 'Due date', 'Name', 'Jio recharge',
  'Check these before saving.', 'I couldn’t read the date. Check the name and add the date before saving.', 'I couldn’t read the name. Check the date and add the name before saving.', 'I couldn’t read this bill. Take the photo again, or type it.',
  'Type locked bills yourself. Locked things are never sent to AI.', 'Reading…', 'Take a photo of the bill', 'Cover account numbers first. The photo is sent to Sarvam to be read, and it isn’t saved.', 'Save changes', 'Save bill',
  'This bill is locked, but your calendar isn’t.', 'Anyone who can see your calendar will see its name and date.', 'Add it anyway', 'Add to calendar', 'Yes, delete this bill', 'Delete bill', 'The calendar gets {dateY} only, with a reminder the day before.', '{Bill}: due date',
  // Important numbers
  'Important numbers', 'Insurer’s helpline', 'Find the number on your insurance card.', 'Health insurance helpline', 'Emergency contact', 'Someone who can come quickly.', 'Ravi bhaiya', 'Call', 'Call {who}', 'Edit', 'Add', 'Phone number', 'Save number', 'Everyone in the family can see and call this number. Guests can’t.',
  // Ghar Score
  'Ghar Score', '{n} out of 10', 'Next: {task}', 'They join with your home code and family PIN. Then tap “Allow unlocking” beside their name.', 'The owner does this on their own phone.', 'Do this now', 'Your home is ready. Everything on the list is done.', 'See what counts', '{n} point', '{n} points', 'Not yet',
  'Save an ID paper', 'Which paper?', 'Where is it kept?', 'Save where it is kept, not its number. If you lock it, it is never sent to AI.',
  'The insurance card has a saved place', 'Save where the insurance card is kept.', 'A bill or recharge has a date', 'Add the date of your next bill or recharge.', 'A second family phone can open locked things', 'Let one more family phone open locked things.',
  'An ID paper has a saved place', 'Save where one ID paper is kept, such as a passport.', 'The medicines have a saved place', 'Save where the medicines are kept.', 'The insurer’s helpline is saved', 'Add your insurer’s helpline number.', 'An emergency contact is saved', 'Add someone to call in an emergency.',
  // Answers
  'This is locked. Say or type the safety word.', '{Who} has the {item}, since {date}.', 'It was due back on {date}.', 'It is due back on {date}.', 'Not in its place. The last known spot for the {item}: {place}.', 'Someone said it is not there anymore.',
  'Look for the {item} here: {place}.', 'Saved on {date}.', 'Saved.', 'Updated.', 'Noted as returned: {item}. Its usual place: {place}.', 'Noted: {item}, not there anymore. Tell me the new place when you find it.', 'Who did you give the {item} to?',
  'Nobody has borrowed it.', 'Nobody has told me about the {item} yet.', 'I know more than one. Which one do you mean?', 'Where is the {item} kept? Say it in one sentence, like "{Item} is in the top drawer."', 'I did not get that. Try "Where is the charger?" or "The charger is in the top drawer."',
  'Guests can look for things but not save them.', 'Guests can look for things but not change them.', '{Bill} is late by {n} day. It was due on {dateY}.', '{Bill} is late by {n} days. It was due on {dateY}.', '{Bill} is due today.', '{Bill} is due on {dateY}.', '{Bill} was marked as done on {dateY}.',
  'It repeats every day.', 'It repeats every month.', 'It repeats every year.', 'It repeats every {n} days.', 'It repeats every {n} months.', 'It repeats every {n} years.', '1 more is late too.', '{n} more are late too.',
  'Which bill is it? Say its name and date, like "Jio recharge 14 January ko khatam hoga".', 'When is the {bill} due? Say it in one sentence, like "{Bill} 14 January".', 'This home already has {n} bills. Delete one first.', 'Nobody has told me when the {bill} is due.',
  'There is no unpaid bill to show you. Save one like this: "Jio recharge 14 January ko khatam hoga".',
  // Problems
  'I don\'t save passwords, PINs or OTPs.', 'I don\'t save card, account or Aadhaar numbers. Save where the paper is kept instead.', 'For your safety, I don\'t save where cash or jewellery is kept.',
  'Use at least two words, such as an animal and a colour.', 'Use a slightly longer safety word.', 'Say or type something first.', 'That item is not here anymore.', 'Unlock this place first.', 'Take a photo of the bill first.', 'That photo could not be read. Take it again.', 'That photo is too large. Take it again.',
  'Choose a real date for the bill.', 'Choose how often it repeats, from 1 to 365.', 'Choose who can see this bill.', 'Name the bill.', 'That bill is not here anymore.', 'The owner has to approve this phone before it can lock bills.', 'Unknown change.', 'Unlock it first.', 'This home already has {n} bills.',
  'Add a name.', 'Add a phone number with 3 to 15 digits.', 'Choose which contact this is.', 'I did not hear anything. Hold the phone closer and try again.', 'Record again, in under 25 seconds.', 'Add a home name and your name.', 'Choose a language from the list.', 'The backup code needs exactly 6 digits.', 'The family PIN needs 4 to 6 digits.',
  'An item with this name is already locked. Unlock it to change it.', 'Name the item.', 'Say where it is kept.', 'This home already has 500 items.', 'Add your name.', 'No home has that code. Check it with the owner.', 'That family PIN is not right.', 'This home already has 25 phones.', 'Too many wrong PINs. Try again in 15 minutes.',
  'Guests cannot open locked things. Ask them to join with the family PIN.', 'That phone is not in this home.', 'Photo not found.', 'This photo is locked.', 'Name this place, such as "Bedroom almirah".', 'Take a photo first.', 'The owner has to approve this phone before it can add locked places.', 'This home already has 60 places.', 'Nothing to say.',
  'The photo is missing. Take it again.', 'This photo is private, so it is not sent to AI. Tap the spot and type the name.', 'I did not hear a word. Say it again or type it.', 'Record the word again.', 'That is not the safety word.', 'The owner has to approve this phone first.', 'Too many wrong tries. Locked for 15 minutes.',
  'Guests can look but not change things.', 'Only the owner can do this.', 'Open the app directly and try again.', 'Open your home first.', 'Add SARVAM_API_KEY to use voice and photos with AI.', 'Sarvam gave an unclear answer. Try again.', 'Today\'s AI limit for this app is used up. Typing still works.', 'Sarvam is busy. Wait a few seconds and try again.', 'Sarvam could not answer. Try again.',
  'Say who took it.', 'Choose the day they took it. It cannot be in the future.', 'The return day cannot be before the day they took it.', 'Something went wrong on our side. Try again.', 'Something went wrong. Try again.', 'No internet. Check your connection and try again.',
  'The connection is stuck. Wait a few seconds and try again.', 'No answer yet. Wait a few seconds and ask again. If you were saving something, check the list first.', 'No answer yet, so this may not be saved. Check the list before you try again.',
  'This photo type does not open here. Use a JPEG or PNG.', 'This photo could not be read.', 'This browser cannot record. Type instead.', 'Allow the microphone in your browser, or type instead.',
] as const;
export type Key = (typeof KEYS)[number];

/** Household words and the sample home, so these need no AI. Everything else people save is translated once by Sarvam and remembered. */
export const HOUSE = [
  'you', 'sharma home', 'locked place', 'a place you have not described yet', 'bedroom almirah', 'kitchen shelf', 'blue file', 'white box', 'top shelf', 'middle shelf', 'bottom shelf', 'left side', 'right side',
  'top drawer', 'first drawer', 'second drawer', 'third drawer', 'bottom drawer', 'drawer', 'shelf', 'almirah', 'cupboard', 'kitchen', 'bedroom', 'bathroom', 'living room', 'store room', 'file', 'box', 'bag',
  'electricity bill', 'water bill', 'gas bill', 'phone bill', 'internet bill', 'mobile recharge', 'recharge', 'dth recharge', 'insurance premium', 'premium', 'bill', 'house rent', 'school fees',
  'passport', 'insurance card', 'charger', 'scissors', 'keys', 'medicines', 'torch', 'umbrella', 'drill', 'toolbox', 'blankets', 'property papers', 'aadhaar card', 'pan card', 'ration card', 'voter id', 'driving licence', 'prescription', 'spectacles', 'remote', 'sewing kit', 'batteries',
  'extension board', 'gas book', 'school certificate', 'marksheet', 'thermometer', 'first aid kit', 'bp machine', 'power bank', 'earphones', 'laptop', 'hdmi cable', 'glue', 'tape', 'hammer', 'screwdriver', 'pliers', 'measuring tape', 'locks', 'matchbox', 'candles', 'lighter', 'mosquito coil', 'iron', 'hair dryer',
  'nail cutter', 'comb', 'towel', 'bedsheet', 'pillow cover', 'water bottle',
] as const;
