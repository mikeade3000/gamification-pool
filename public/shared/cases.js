// Ten branching cases. Choice = [text, quality 0-2, next scene, consequence shown to the student].
// Every route passes through d1, d2 and d3; weak choices lead through a recovery scene (r1, r2).
const K = (title, brief, outcomes, nodes, ends, written) => ({ title, brief, outcomes: outcomes.map(([a, b, c, d]) => [a, b, c, d]), nodes, ends, written });
export const CASES = {
  physics: K('The bridge that sways', 'A new footbridge opened this morning. With 200 people on it, the deck began to sway sideways and people grabbed the rails. You lead the engineering physics team.',
    [['Plan measurements that test a physical explanation', 'Apply', 'Choose what to measure first', 'First decision and any recovery'], ['Diagnose resonance from frequency data', 'Analyse', 'Interpret accelerometer readings', 'Second decision and any recovery'], ['Select a remedy that addresses the cause', 'Evaluate', 'Compare engineering options', 'Final decision and written case']],
    { d1: { o: 0, x: 'The bridge is closed. The mayor wants an answer by tonight. You have a small team and a van of equipment. What do you do first?', c: [
      ['Measure how the deck moves with accelerometers, both empty and with a walking group', 2, 'd2', 'You get clean frequency data in two hours. The deck rings at one clear frequency.'],
      ['Load the deck with sandbags to check that it is strong enough for a crowd of 200 people', 0, 'r1', 'The deck holds easily. It was never about strength, and four hours have gone.'],
      ['Interview witnesses and ask each one to sketch how the deck moved under them', 1, 'r1', 'Everyone agrees it moved sideways and grew with the crowd. Useful, but you have no numbers.']] },
    r1: { o: 0, x: 'It is late afternoon. The mayor’s office rings again. You still do not know how fast the bridge sways.', c: [
      ['Measure the sway now, with accelerometers and a walking group', 2, 'd2', 'The data arrives at dusk, later than you hoped but clear.'],
      ['Estimate the frequency from a phone video that a visitor took this morning', 1, 'd2', 'The video gives about one sway a second, with a wide uncertainty. It will do for now.']] },
    d2: { o: 1, x: 'The empty deck sways naturally at 0.95 Hz. People walk at about two steps a second, pushing left then right, so each person’s sideways push repeats at about 1 Hz. The sway grew sharply once the crowd passed 160 people. What is happening?', c: [
      ['Sideways pushes near the deck’s natural frequency add energy faster than it is lost', 2, 'd3', 'Your team agrees. Above a critical number of walkers, the crowd adds more energy than the deck can lose. Whether people must also fall into step is still debated.'],
      ['The crowd is simply too heavy for the deck, so it bends further and further until it begins to move', 0, 'r2', 'A colleague points out that weight acts downwards. The deck moved sideways.'],
      ['Wind is blowing across the river and making the whole bridge swing from side to side as people walk', 0, 'r2', 'The weather log shows still air all morning.']] },
    r2: { o: 1, x: 'Your explanation does not fit the evidence. A colleague lays two numbers side by side: 0.95 Hz for the deck, 1 Hz for the walkers’ sideways push.', c: [
      ['Compare the two frequencies, and recognise resonance when you see it', 2, 'd3', 'The pattern is clear at last. Small pushes at the right moment add up.'],
      ['Call it a coincidence, but plan for some vibration anyway', 1, 'd3', 'You move on, but your report will be harder to defend.']] },
    d3: { o: 2, x: 'The mayor wants the bridge open safely. You have budget for one main remedy.', c: [
      ['Fit dampers that absorb the sideways energy, then retest with a crowd', 2, 'end', 'The dampers remove energy faster than walkers can add it. The sway stays tiny in the crowd test.'],
      ['Limit the bridge to 100 people at a time, permanently', 1, 'end', 'It is safe while the limit is enforced, but the cause remains and queues form daily.'],
      ['Pour heavy concrete on the deck so that it is harder to move', 0, 'end', 'The extra mass lowers the natural frequency without removing energy. The sway returns at a slower walking pace.']] } },
    { strong: 'The bridge reopens. Your report links the cause, the evidence and the remedy, and other cities ask for it.', fair: 'The bridge reopens, but your report leaves questions that the council asks you to answer.', weak: 'The bridge stays shut. An outside team is called in to start the investigation again.' },
    'Explain to the mayor, in plain words, why the bridge swayed and why your remedy works.'),

  chemistry: K('The bottle with no label', 'You are clearing an old chemical store before an inspection. At the back is a glass bottle of clear liquid. The label has rotted away. The inspector arrives in three hours.',
    [['Manage chemical risk before testing', 'Apply', 'Choose how to handle the unknown', 'First decision and any recovery'], ['Select tests that distinguish between ions', 'Analyse', 'Choose a sequence of tests', 'Second decision and any recovery'], ['Decide on safe disposal from evidence', 'Evaluate', 'Choose what to do with the bottle', 'Final decision and written record']],
    { d1: { o: 0, x: 'The bottle is half full and its stopper is stained. What do you do first?', c: [
      ['Put on protective equipment and sample a few drops in the fume cupboard', 2, 'd2', 'The stopper comes free with no smell and no fumes. That proves nothing, so you stay careful.'],
      ['Open it at the shelf and gently waft the vapour towards you to identify the liquid', 0, 'r1', 'You smell nothing, but a drop from the stopper burns a hole in your sleeve. Some dangerous liquids give no warning.'],
      ['Leave it on the shelf, and tell the inspector that it is probably just some old distilled water', 0, 'r1', 'Your supervisor stops you. An unknown must be treated as hazardous.']] },
    r1: { o: 0, x: 'Your supervisor asks you to pause and restart properly. “What do we assume about any unknown?”', c: [
      ['That it is hazardous, so protect yourself and use only tiny samples', 2, 'd2', 'You restart correctly, with 40 minutes lost.'],
      ['That it is safe if it looks clear and has no smell', 0, 'd2', 'Your supervisor insists on the fume cupboard and stays to watch you.']] },
    d2: { o: 1, x: 'You add a few drops to plenty of water, and indicator paper shows pH 1. The store’s old register lists hydrochloric, sulfuric and nitric acid. Which test do you run on your diluted sample?', c: [
      ['Barium chloride with HCl on one portion, silver nitrate with nitric acid on another', 2, 'd3', 'The barium test gives a dense white precipitate. The silver test stays clear. It is sulfate: sulfuric acid.'],
      ['Magnesium ribbon, then test the gas it gives off with a lighted splint', 0, 'r2', 'Hydrogen pops. That confirms an acid, which you already knew.'],
      ['Silver nitrate acidified with hydrochloric acid, and look for a white precipitate', 0, 'r2', 'A white precipitate forms, but the hydrochloric acid you added would cause that by itself.']] },
    r2: { o: 1, x: 'You have used an hour and cannot yet tell the three acids apart. You need a test for the negative ion that nothing you add can imitate.', c: [
      ['Test a fresh portion with barium chloride and hydrochloric acid', 2, 'd3', 'A dense white precipitate of barium sulfate appears. The bottle holds sulfuric acid.'],
      ['Evaporate some of the liquid over a flame to see what is left in the dish', 0, 'd3', 'Your supervisor stops you before choking fumes form, and runs the barium chloride test instead: sulfate.']] },
    d3: { o: 2, x: 'It is sulfuric acid, and a density check shows it is concentrated. The inspector arrives in 30 minutes. What do you do with the bottle?', c: [
      ['Label it fully, place it in acid storage and book licensed disposal', 2, 'end', 'The inspector reads the label and the test record, and moves on.'],
      ['Neutralise the whole bottle in the sink with solid sodium hydroxide, then rinse it away', 0, 'end', 'The mixture boils and spits. Concentrated acid and strong alkali release a great deal of heat.'],
      ['Write “acid” on a new label and put it back on the shelf', 1, 'end', 'Better than before, but the inspector asks which acid, how strong and who tested it.']] } },
    { strong: 'The store passes. The inspector asks to use your record as a model for other laboratories.', fair: 'The store passes with conditions. You must rewrite the procedure for unknown chemicals.', weak: 'The inspector closes the store until staff are retrained.' },
    'Write the entry for the chemical register: what the bottle holds, how you know, and how it must be handled.'),

  'industrial-chemistry': K('Reactor running hot', 'You are the shift chemist at a resin plant. A batch reactor should hold 80 °C. It reads 86 °C and is climbing by one degree a minute. The reaction gives out heat, and relief valves open at 120 °C.',
    [['Respond to a loss of temperature control', 'Apply', 'Choose the first action under pressure', 'First decision and any recovery'], ['Diagnose the cause from process data', 'Analyse', 'Read trends from the control room', 'Second decision and any recovery'], ['Recommend a change that prevents recurrence', 'Evaluate', 'Compare safety measures', 'Final decision and written report']],
    { d1: { o: 0, x: 'The alarm sounds. Monomer is still being fed to the reactor. What do you do first?', c: [
      ['Stop the monomer feed and open the cooling fully', 2, 'd2', 'The rise slows to half a degree a minute. You have bought time.'],
      ['Open the cooling a little and keep feeding', 0, 'r1', 'Fresh monomer keeps adding heat. The reading passes 95 °C.'],
      ['Call the plant manager and wait', 0, 'r1', 'Nobody answers for four minutes. The reading passes 92 °C.']] },
    r1: { o: 0, x: 'The temperature is rising faster now. A reaction speeds up as it warms, and that makes still more heat.', c: [
      ['Stop the feed, cool fully and clear people from the area', 2, 'd2', 'The rise begins to slow. The area is empty and safe.'],
      ['Stop the feed and watch the temperature closely', 1, 'd2', 'It helps, but the monomer already inside keeps reacting. The operator turns on full cooling.']] },
    d2: { o: 1, x: 'The trends show normal cooling-water flow, a feed rate on target, and stirrer power that fell to almost zero 20 minutes ago. The feed ran throughout. What went wrong?', c: [
      ['The stirrer failed, so heat was trapped and unreacted monomer built up', 2, 'd3', 'It fits every trend. You warn the team not to restart the stirrer: mixing it all at once could cause a runaway.'],
      ['The cooling water failed, so the jacket could not carry the heat away', 0, 'r2', 'The flow meter and the pump both show normal readings.'],
      ['The stirrer failed, so restart it at full speed now to even out the heat', 0, 'r2', 'The operator stops you. The layers would mix at once and react together.']] },
    r2: { o: 1, x: 'The process engineer asks: “If the stirrer stopped but the feed did not, what is sitting in that reactor?”', c: [
      ['Unreacted monomer: keep cooling and bubble in inhibitor with nitrogen', 2, 'd3', 'The nitrogen bubbles spread the inhibitor gently while the stirrer stays off. The reaction slows, and the temperature starts to fall.'],
      ['Finished resin: drain it to the storage tank while it is still hot and fluid', 0, 'd3', 'The engineer refuses, because draining would move the danger to the tank. Inhibitor is bubbled in with nitrogen instead.']] },
    d3: { o: 2, x: 'The reactor is safe and the batch is lost. Management will fund one change first. Which do you recommend?', c: [
      ['An interlock that cuts the feed when the stirrer stops', 2, 'end', 'It breaks the chain of events at its start, and does not rely on anyone noticing.'],
      ['A louder temperature alarm, with a second one in the office', 1, 'end', 'People will hear it sooner, but monomer will still build up before it sounds.'],
      ['A larger relief valve, so that the reactor can safely run hotter', 0, 'end', 'Running hotter uses up the safety margin. A relief valve limits the damage from a runaway; it does not prevent one.']] } },
    { strong: 'The interlock is fitted within a month, and your timeline becomes a training case.', fair: 'The plant restarts, but the safety review asks for a stronger analysis of the cause.', weak: 'The regulator suspends production until an outside team has reviewed the plant.' },
    'Write the incident summary: what happened, why, and what must change. Give the evidence for the cause.'),

  astronomy: K('A signal from the dish', 'It is 2 a.m. at the radio telescope. A bright pulse lasting a few thousandths of a second has just crossed your screen. Nobody has seen a source in this part of the sky before.',
    [['Rule out interference before claiming a discovery', 'Apply', 'Choose the first check', 'First decision and any recovery'], ['Use dispersion to estimate distance', 'Analyse', 'Interpret arrival times across frequencies', 'Second decision and any recovery'], ['Decide how to share an uncertain result', 'Evaluate', 'Choose when and how to announce', 'Final decision and written notice']],
    { d1: { o: 0, x: 'Your heart is racing. What do you check first?', c: [
      ['Whether it appeared in one beam only and matches no known local source', 2, 'd2', 'It is in one beam of thirteen. Local interference would normally show in many. This looks like the sky.'],
      ['Whether anyone else has posted about a strange signal online tonight', 0, 'r1', 'Nobody has. That tells you nothing about what it is.'],
      ['Whether the pulse is bright enough above the noise to be interesting to others', 1, 'r1', 'It is very bright. So is a microwave oven opened too early.']] },
    r1: { o: 0, x: 'Your colleague wakes and asks the obvious question: “How do you know it is not from the kitchen?”', c: [
      ['Compare all the beams, and check the site’s interference log', 2, 'd2', 'One beam only, and the log is empty. It came from the sky.'],
      ['Point at the same place and wait for it to repeat', 1, 'd2', 'An hour passes with nothing. You check the beams at last: only one saw it.']] },
    d2: { o: 1, x: 'High radio frequencies arrived first, and low ones about a second later. The delay follows 1/frequency². It is five times what all the gas in our galaxy could cause in that direction. What does this mean?', c: [
      ['It crossed more ionised gas than our galaxy holds, so it is probably beyond it', 2, 'd3', 'You may have a fast radio burst. The delay points to a distant galaxy.'],
      ['The source sent its low frequencies later on purpose, which suggests that someone built it', 0, 'r2', 'The curve matches the physics of ionised gas exactly. No intention is needed.'],
      ['The telescope’s receiver responds more slowly at low frequencies than at high ones', 0, 'r2', 'Tests on known pulsars show that the receiver is working normally.']] },
    r2: { o: 1, x: 'You look again. Free electrons in space slow low radio frequencies more than high ones. More electrons on the path mean a longer delay.', c: [
      ['Use the delay to measure the gas, and compare it with our galaxy', 2, 'd3', 'Five times our galaxy’s share. The source is almost certainly far outside it.'],
      ['Assume that the source sits inside a dense cloud of gas close to us', 1, 'd3', 'Possible, but maps show no such cloud there. A distant source fits better.']] },
    d3: { o: 2, x: 'You have one burst, good evidence and a sleepless team. What next?', c: [
      ['Alert other observatories with the data and uncertainty, and ask for follow-up', 2, 'end', 'Within hours, three telescopes are watching the same spot.'],
      ['Tell the press that you have detected a message from aliens', 0, 'end', 'The headline travels faster than the correction. Your team spends a month explaining.'],
      ['Say nothing to anyone until you have seen it ten times', 1, 'end', 'Careful, but any fading afterglow has gone by the time others look.']] } },
    { strong: 'Another telescope catches a repeat burst and finds its home galaxy. Your alert is the first citation.', fair: 'The burst is accepted as real, but referees ask for checks you could have done that night.', weak: 'The event is listed as “unconfirmed”. Someone else will find the next one.' },
    'Write the alert to other observatories: what you saw, why you think it is real, and what you do not yet know.'),

  'materials-science': K('The broken crank', 'A steel pedal crank snapped while a cyclist was climbing a hill. It had been ridden for three years. The maker has 40,000 more on the road and wants to know whether to recall them.',
    [['Preserve and examine failure evidence', 'Apply', 'Choose how to handle the broken part', 'First decision and any recovery'], ['Identify a failure mechanism from a fracture surface', 'Analyse', 'Read the marks on the metal', 'Second decision and any recovery'], ['Recommend a design change and a safety action', 'Evaluate', 'Compare fixes and recall options', 'Final decision and written advice']],
    { d1: { o: 0, x: 'The two halves arrive in a box, dirty and slightly rusty. What do you do first?', c: [
      ['Photograph both halves, protect the surfaces and use low magnification', 2, 'd2', 'Under the microscope the surface tells a story, and it is intact.'],
      ['Fit the two halves back together, to see how well the two broken faces match', 0, 'r1', 'Metal grinds on metal. Some of the finest marks are gone.'],
      ['Clean both of the broken surfaces with a wire brush, so that the marks are easier to see', 0, 'r1', 'The rust comes off, and so does part of the evidence.']] },
    r1: { o: 0, x: 'Some detail has been lost. One area near the edge is still untouched.', c: [
      ['Stop, record what was done and examine the untouched area', 2, 'd2', 'Enough remains to read the pattern.'],
      ['Ask the maker for a new crank and break that one instead to compare', 1, 'd2', 'It breaks by overload and looks quite different, which is a clue. You return to the original.']] },
    d2: { o: 1, x: 'Most of the surface is smooth, with curved lines like tide marks spreading from a point at a sharp inner corner. The last fifth is rough and torn. How did it fail?', c: [
      ['Fatigue: a crack grew from the corner with each load until the rest tore', 2, 'd3', 'The tide marks record the crack’s growth over thousands of pedal strokes.'],
      ['A single overload: the cyclist pushed too hard on the hill', 0, 'r2', 'One overload would leave a rough surface all over. Four fifths of this one is smooth.'],
      ['Corrosion: rust ate through the metal', 0, 'r2', 'The rust is a thin film that formed after the break.']] },
    r2: { o: 1, x: 'Your explanation has to account for the smooth area, the curved lines and the rough final patch together.', c: [
      ['Read them in order: a crack starts, grows in steps, then breaks', 2, 'd3', 'That is fatigue, and it explains all three features.'],
      ['Blame poor steel and order a chemical analysis', 1, 'd3', 'The steel meets its specification. You come back to the tide marks: fatigue.']] },
    d3: { o: 2, x: 'The crack began at a corner with a radius of only 0.5 mm. The maker asks what to do about new cranks and the 40,000 in use.', c: [
      ['Enlarge the corner radius, and recall the existing cranks for inspection', 2, 'end', 'Tests show the new shape lasts many times longer. Inspectors find 60 cracked cranks in the recall.'],
      ['Switch to a harder steel, and keep the present shape', 0, 'end', 'The sharp corner still concentrates the stress, and harder steel can be less tolerant of cracks.'],
      ['Enlarge the radius on new cranks, and say nothing to anyone about the older ones', 0, 'end', 'The next failure is on a busy road, and your report is evidence that the maker knew.']] } },
    { strong: 'The recall finds cracked cranks before they break. The new design becomes the company standard.', fair: 'The design is improved, but the safety panel wants a clearer explanation of the cause.', weak: 'More cranks fail, and the investigation is handed to another laboratory.' },
    'Advise the maker: how the crank failed, how you know, and what they must do now.'),

  mathematics: K('The formula that never fails', 'A start-up says it has found a formula that produces only prime numbers: n² + n + 41. It has tested every n from 0 to 39 and wants to base a security product on it. You are the mathematician they hire to sign it off.',
    [['Distinguish evidence from proof', 'Understand', 'Respond to forty successful tests', 'First decision and any recovery'], ['Construct a counterexample', 'Analyse', 'Search with structure, not luck', 'Second decision and any recovery'], ['State a correct, provable claim', 'Evaluate', 'Repair the claim and advise the client', 'Final decision and written opinion']],
    { d1: { o: 0, x: 'The founder says: “Forty cases, forty primes. That is proof.” How do you reply?', c: [
      ['“It is evidence for forty cases. A claim about every n needs a proof.”', 2, 'd2', 'The founder frowns, then nods. You have an hour to settle it.'],
      ['“Test every value of n up to 1,000 on a computer. If they are all prime, I will sign.”', 1, 'r1', 'The computer is running. Even a million successes would not cover every n.'],
      ['“Forty in a row cannot possibly be luck, so I am happy to sign it today.”', 0, 'r1', 'Your pen is on the page when a colleague asks: “What happens at n = 40?”']] },
    r1: { o: 0, x: 'Your colleague asks: “How many examples does it take to prove something for all whole numbers?”', c: [
      ['“No number is enough. But one failure disproves it.”', 2, 'd2', 'Exactly. So you go looking for a failure.'],
      ['“A few thousand, provided that they are chosen at random.”', 0, 'd2', 'Your colleague shakes their head: random checks can miss a failure for ever. You look for one directly.']] },
    d2: { o: 1, x: 'You suspect that the formula fails somewhere. How do you look?', c: [
      ['Force a common factor: try n = 41, where 41 divides every term', 2, 'd3', '41² + 41 + 41 = 41 × 43 = 1,763. It is not prime. The claim is false.'],
      ['Try random large values of n on a computer until one of them fails', 1, 'r2', 'You find one eventually, but you cannot say why it fails.'],
      ['Try to prove it by induction', 0, 'r2', 'The inductive step will not go through. Knowing that one value is prime tells you nothing about the next.']] },
    r2: { o: 1, x: 'Look at the structure: n² + n + 41 = n(n + 1) + 41. When would 41 divide the whole expression?', c: [
      ['When 41 divides n or n + 1, so try n = 40 or n = 41', 2, 'd3', '40 × 41 + 41 = 41² = 1,681. The very first untested value fails.'],
      ['When n is even, so try n = 2 and then n = 4', 0, 'd3', 'n = 2 gives 47, which is prime. Your colleague suggests n = 40, which gives 41².']] },
    d3: { o: 2, x: 'The founder is upset. “So it is worthless?” What do you put in your report?', c: [
      ['Prime for n = 0 to 39, but composite for every n > 0 where 41 divides n or n + 1', 2, 'end', 'It is precise and provable. The “n > 0” matters: at n = 0 the value is 41 itself, which is prime. You also recommend a tested primality algorithm.'],
      ['The formula is safe as long as they avoid n = 40 and n = 41', 0, 'end', 'It fails at n = 44 too, and infinitely often after that.'],
      ['The formula does not work, so the company should not base its new product on it', 1, 'end', 'True, but the client does not learn why, or what to do instead.']] } },
    { strong: 'The company changes course before launch. The founder keeps your report framed on the wall.', fair: 'The product is stopped, but your report needs a follow-up meeting to explain it.', weak: 'The product ships with a flaw that a student finds in a week.' },
    'Write your professional opinion for the client: is the claim true, how do you know, and what can they safely say?'),

  'applied-mathematics': K('The reservoir forecast', 'A city’s reservoir is falling. Officials have 24 monthly readings and need a six-month forecast before they decide on rationing. You are asked to build the model.',
    [['Choose a model that reflects the mechanism', 'Apply', 'Select a modelling approach', 'First decision and any recovery'], ['Validate a model on unseen data', 'Analyse', 'Test the forecast honestly', 'Second decision and any recovery'], ['Communicate uncertainty for a decision', 'Evaluate', 'Report the result to officials', 'Final decision and written briefing']],
    { d1: { o: 0, x: 'You have monthly levels, rainfall and how much the city uses. Which model do you start with?', c: [
      ['A water balance: change = inflow − use − evaporation, fitted to the data', 2, 'd2', 'Every term means something, so officials can ask “what if we use less?”'],
      ['A ninth-degree polynomial, because it passes closest to the data', 0, 'r1', 'It fits the past beautifully. Six months ahead it predicts a level above the dam wall.'],
      ['A straight line through the points', 1, 'r1', 'Simple and stable, but it ignores the rainy season entirely.']] },
    r1: { o: 0, x: 'A hydrologist looks at your forecast. “Where is the rain in this model?”', c: [
      ['Rebuild it as a water balance with seasonal inflow', 2, 'd2', 'The new model is less flattering to the past, and far more sensible about the future.'],
      ['Keep the curve, and add a seasonal wave on top of it', 1, 'd2', 'It is better, but it cannot answer questions about rationing. You add water use as a term.']] },
    d2: { o: 1, x: 'The model matches the 24 months well. How do you check that it can forecast?', c: [
      ['Fit it to the first 18 months, predict the last six and compare', 2, 'd3', 'It misses by about 4% on average. Now you know how far to trust it.'],
      ['Report how closely it fits all 24 months, since more data gives a better test', 0, 'r2', 'The fit is excellent. The hydrologist asks how it does on months it has not seen.'],
      ['Adjust the rates by hand until every known point is matched exactly', 0, 'r2', 'The rates now describe noise. One suggests that water evaporates backwards.']] },
    r2: { o: 1, x: 'A good fit to known data does not show that a model can predict.', c: [
      ['Hold back the last six months and test the forecast on them', 2, 'd3', 'The typical error is about 4%. That is an honest number.'],
      ['Compare it with a neighbouring city’s reservoir', 1, 'd3', 'Interesting, but its rivers are different. You run the hold-back test as well: 4%.']] },
    d3: { o: 2, x: 'Your model predicts the level will reach the emergency line in month five, with a plausible range from month four to never. What do you tell officials?', c: [
      ['Give the range, the rain assumption, and results with and without rationing', 2, 'end', 'They can see the risk and what they can change. They choose mild rationing now.'],
      ['Say plainly that the level will reach the emergency line in month five', 1, 'end', 'Clear, but it rains in month three and they stop trusting your forecasts.'],
      ['Say that the future is too uncertain to predict, so that no forecast is possible', 0, 'end', 'They wait. A decision made without information is still a decision.']] } },
    { strong: 'Mild rationing works. The city asks you to run the model every month.', fair: 'The city acts, but asks an adviser to check the forecast before the next decision.', weak: 'The forecast is set aside, and the city decides by guesswork.' },
    'Write a half-page briefing for officials: your forecast, how uncertain it is, and what they can do.'),

  statistics: K('The promising remedy', 'A company believes its herbal drink improves sleep. It has money for one study with 200 volunteers and has asked you to design it, analyse it and tell the truth about it.',
    [['Design a study that supports a causal claim', 'Apply', 'Choose how to compare groups', 'First decision and any recovery'], ['Recognise multiple testing', 'Analyse', 'Respond to an unexpected result', 'Second decision and any recovery'], ['Report results honestly', 'Evaluate', 'Choose what the company may claim', 'Final decision and written summary']],
    { d1: { o: 0, x: 'How do you set up the study?', c: [
      ['Assign people at random to the drink or a look-alike, without telling them which', 2, 'd2', 'The groups are comparable. You also fix the main outcome in advance, so nobody can move the goalposts.'],
      ['Give everyone the drink for a month, and compare their sleep before and after taking it', 0, 'r1', 'Sleep improves. It might also have improved because people expected it to, or because the weather cooled.'],
      ['Let volunteers choose whether to have the drink', 0, 'r1', 'Those who choose it already care more about sleep. The groups differ from the start.']] },
    r1: { o: 0, x: 'A reviewer asks: “What would have happened to these people without the drink?”', c: [
      ['Start again with random groups and a look-alike drink', 2, 'd2', 'It costs three weeks, but the comparison is now fair.'],
      ['Keep the data, and adjust the results for age and for sex', 1, 'd2', 'That helps with two differences, but not with those you did not measure. The reviewer insists on randomising.']] },
    d2: { o: 1, x: 'The result for the main outcome, hours of sleep, is p = 0.41. The company checked 20 other outcomes, and one, “feeling refreshed on Tuesdays”, has p = 0.03. They are delighted. What do you say?', c: [
      ['One false positive in 20 is no surprise, and the main outcome shows no clear effect', 2, 'd3', 'The room goes quiet. It is the right answer.'],
      ['The p-value of 0.03 is below 0.05, so the drink works, at least on Tuesday mornings', 0, 'r2', 'A journalist would enjoy that headline. A statistician would not.'],
      ['Collect more volunteers until the main outcome is significant', 0, 'r2', 'Stopping when you like the answer makes false positives far more likely.']] },
    r2: { o: 1, x: 'Suppose the drink does nothing. You run 20 independent tests at the 5% level. How surprised should you be to see one below 0.05?', c: [
      ['Not at all: the chance of at least one is about 64%', 2, 'd3', '1 − 0.95²⁰ ≈ 0.64. The Tuesday result is what chance looks like.'],
      ['Very: the chance is only 5%', 0, 'd3', 'That is the chance for one test. For 20 tests it is about 64%.']] },
    d3: { o: 2, x: 'The company must publish something. What do you recommend?', c: [
      ['Publish the main result and every outcome tested, and make no sleep claim', 2, 'end', 'With its confidence interval, the report is honest and useful to the next researcher.'],
      ['Publish the Tuesday result, and mention all of the other outcomes in a footnote', 0, 'end', 'A regulator reads footnotes. The advertisement is withdrawn.'],
      ['Publish nothing about the study, because the main outcome showed no clear effect at all', 1, 'end', 'Nobody is misled today, but the next team wastes money repeating your study.']] } },
    { strong: 'The company drops the claim and earns a reputation for honesty. Your report is cited in a review.', fair: 'No false claim is made, but a reviewer still finds gaps in how the study was handled.', weak: 'The claim is withdrawn after a complaint, and your name is on it.' },
    'Write a summary for the public: what was tested, what was found, and what it does not show.'),

  'actuarial-science': K('The motor book in trouble', 'Claims on an insurer’s motor policies rose 30% last year. The board wants a flat 30% increase on every premium. You are the pricing actuary, and the meeting is on Friday.',
    [['Separate the drivers of claims cost', 'Apply', 'Choose the first analysis', 'First decision and any recovery'], ['Treat large claims appropriately', 'Analyse', 'Handle an outlier', 'Second decision and any recovery'], ['Recommend fair and sustainable rates', 'Evaluate', 'Compare pricing strategies', 'Final decision and written paper']],
    { d1: { o: 0, x: 'You have five years of policies and claims. What do you look at first?', c: [
      ['Claims per car-year and average claim cost, split by driver and vehicle', 2, 'd2', 'The number of claims per car is steady. The average cost has jumped, mostly for one vehicle type.'],
      ['Total claims paid in each year', 0, 'r1', 'The total rose 30%, which you knew. You cannot tell whether that is more cars, more crashes or dearer repairs.'],
      ['Claims paid as a percentage of premiums each year', 1, 'r1', 'The ratio has worsened. It shows there is a problem, but not where it is.']] },
    r1: { o: 0, x: 'The finance director asks: “Are we insuring more cars, having more crashes, or paying more for each one?”', c: [
      ['Divide by exposure, then split into frequency and severity', 2, 'd2', 'Frequency is flat. Severity has jumped. Now you know where to look.'],
      ['Assume that there are more crashes, and look for the bad drivers', 0, 'd2', 'The data do not support it: claims per car are flat. You turn to the average cost instead.']] },
    d2: { o: 1, x: 'One accident cost as much as 400 ordinary claims. It explains a third of last year’s increase. How do you treat it?', c: [
      ['Cap large claims at a threshold and spread the excess across the whole book', 2, 'd3', 'Checked against several years, the underlying increase is about 20%, not 30%. The large claim is still paid for.'],
      ['Leave it in the data for that vehicle type', 0, 'r2', 'That group’s premium triples because of a single bad day.'],
      ['Delete it from the data, because it is an outlier that badly distorts the average', 0, 'r2', 'The premium now assumes that large accidents never happen. They do.']] },
    r2: { o: 1, x: 'The large claim was real, but it was also rare. Your premium must allow for such events without pretending they happen every year to the same group.', c: [
      ['Cap it, and share the excess using long-run experience', 2, 'd3', 'It is the usual approach, and the underlying rise is now clear: about 20%.'],
      ['Count half of it this year', 1, 'd3', 'It is a compromise with no reasoning behind it. The reviewer asks for a proper cap: about 20%.']] },
    d3: { o: 2, x: 'The underlying rise is 20%, nearly all from one vehicle type whose repairs have become expensive. What do you recommend?', c: [
      ['Raise rates mainly for that vehicle type, in phases, with a review', 2, 'end', 'Premiums follow the risk. Most careful customers see little change and stay.'],
      ['Raise every premium by 30%, as the board asked you to do at the start', 0, 'end', 'Low-risk customers leave for rivals. Those who stay cost more, and the ratio worsens again.'],
      ['Raise every premium by 20%, so that all customers share the extra cost equally', 1, 'end', 'The total is about right this year, but low-risk customers pay for others and begin to leave.']] } },
    { strong: 'The book returns to profit without losing its best customers.', fair: 'Rates are corrected, but the board asks for a second analysis within a quarter.', weak: 'Good risks leave, losses grow and the regulator asks for an explanation.' },
    'Write the recommendation for the board. Explain why a flat 30% increase would not work.'),

  'operations-research': K('Vaccines before dark', 'A health agency must deliver vaccines to 30 villages with four vans. The doses spoil after eight hours out of the cold. Yesterday two villages were missed. You have been asked to plan tomorrow’s routes.',
    [['Formulate an optimisation problem', 'Apply', 'Set the objective and constraints', 'First decision and any recovery'], ['Resolve an infeasible model', 'Analyse', 'Find which constraints conflict', 'Second decision and any recovery'], ['Choose a plan that is robust in practice', 'Evaluate', 'Compare the cheapest plan with a safer one', 'Final decision and written plan']],
    { d1: { o: 0, x: 'What should the model try to achieve?', c: [
      ['Reach every village within time and capacity limits, then minimise driving', 2, 'd2', 'The health goal comes first, and efficiency second.'],
      ['Drive the fewest kilometres in total, so that fuel and drivers’ time cost as little as possible', 0, 'r1', 'The solver returns a perfect plan: stay at the depot, and drive 0 km.'],
      ['Give each van the same number of villages, so that the work is shared out fairly', 1, 'r1', 'It looks fair, but one van gets all the mountain roads and runs out of time.']] },
    r1: { o: 0, x: 'The programme director asks: “What must never happen tomorrow?”', c: [
      ['A missed village or a spoiled dose: make both of them hard limits', 2, 'd2', 'The model now protects what matters.'],
      ['An expensive route: limit the fuel budget', 0, 'd2', 'The director disagrees. Missing a village is worse. You add the two constraints.']] },
    d2: { o: 1, x: 'The solver reports “infeasible”: no plan satisfies every rule. What do you do?', c: [
      ['Relax the rules one at a time, with penalties, to find which conflict', 2, 'd3', 'Two remote villages have clinics that open only at 9 a.m. No van can reach both in time.'],
      ['Buy a faster solver, which can search more plans', 0, 'r2', 'It reports “infeasible” more quickly.'],
      ['Drop the two farthest villages', 0, 'r2', 'The plan works, and repeats yesterday’s failure.']] },
    r2: { o: 1, x: '“Infeasible” is information. It means some of your rules cannot all be true together.', c: [
      ['Let each rule be broken at a cost, and see which ones break', 2, 'd3', 'It breaks the 9 a.m. opening time at two remote clinics. That is the conflict.'],
      ['Remove the eight-hour limit, since it rules out most of the routes', 0, 'd3', 'The director refuses: spoiled doses protect nobody. You test the opening times and find the conflict there.']] },
    d3: { o: 2, x: 'One of the two clinics agrees to open at 7 a.m. You now have two plans. Plan A is the shortest but leaves five minutes to spare on two routes. Plan B takes 6% longer with at least 45 minutes to spare. Which do you choose?', c: [
      ['Plan B, because delays are certain and a missed limit costs a village', 2, 'end', 'A bridge is closed and one van loses 30 minutes. Every village is still reached.'],
      ['Plan A, because it is the optimal plan and takes less driving time than Plan B', 0, 'end', 'It was optimal for a world without punctures. One van misses its limit by noon.'],
      ['Plan A, with a number to call if there are problems', 1, 'end', 'The call comes at 11 a.m. You save one route by sending a taxi.']] } },
    { strong: 'All 30 villages are reached. The agency adopts your model for the whole region.', fair: 'The vaccines go out, but the agency wants a stronger model before the next campaign.', weak: 'Villages are missed again, and the agency goes back to planning by hand.' },
    'Explain your plan to the drivers and the director: what it protects, what it costs, and what to do if a van is delayed.'),
};
export const NODES = ['d1', 'r1', 'd2', 'r2', 'd3'];
