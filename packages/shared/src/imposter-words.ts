/** Secret words by category, each with the vague hint an imposter gets instead. */
const lists: Record<string, string> = {
  Food: "Pizza:Shared|Sushi:Rolled|Popcorn:Loud|Pancakes:Morning|Watermelon:Summer|Chocolate:Melts|Spaghetti:Messy|Taco:Folded|Ice cream:Quick|Cheese:Aged|Honey:Sticky|Pretzel:Twisted|Avocado:Pit|Burrito:Wrapped|Doughnut:Hole|Lemonade:Stand|Garlic:Breath|Waffle:Squares|Pickle:Jar|Marshmallow:Campfire|Ramen:Steam|Cinnamon:Bark|Coconut:Shell|Ketchup:Bottle|Mushroom:Damp|Cereal:Box|Birthday cake:Yearly|Hot sauce:Dare",
  Animals: "Penguin:Formal|Octopus:Clever|Giraffe:Reach|Chameleon:Blend|Kangaroo:Pocket|Owl:Night|Shark:Fin|Bee:Busy|Sloth:Slow|Peacock:Show-off|Hedgehog:Ball|Dolphin:Friendly|Bat:Upside down|Camel:Desert|Snail:Trail|Parrot:Repeat|Elephant:Memory|Butterfly:Change|Crocodile:Patient|Hamster:Wheel|Jellyfish:Drift|Raccoon:Trash|Wolf:Pack|Spider:Corner|Flamingo:Balance|Skunk:Warning|Beaver:Builder|Goldfish:Bowl",
  Places: "Airport:Waiting|Library:Quiet|Beach:Towel|Museum:Old|Hospital:Bright|Cinema:Dark|Volcano:Pressure|Desert:Empty|Castle:Defence|Space station:Floating|Supermarket:Aisle|Lighthouse:Lonely|Zoo:Fence|Theme park:Queue|Submarine:Pressure|Jungle:Thick|Farm:Early|Gym:Mirror|Bakery:Warm|Haunted house:Creak|Subway:Crowded|Igloo:Blocks|Treehouse:Secret|Pyramid:Ancient|Waterfall:Mist|Bowling alley:Shoes|Car wash:Foam|Dentist:Chair",
  "Math & science": "Pi:Endless|Triangle:Strong|Gravity:Down|Magnet:Attract|Parabola:Arc|Fraction:Share|Telescope:Far|Microscope:Tiny|Black hole:Escape|Rainbow:Angle|Lightning:Sudden|Prime number:Alone|Pendulum:Repeat|Volume:Fill|Atom:Building block|Fossil:Buried|Zero:Nothing|Infinity:Forever|Circle:Around|Robot:Program|Battery:Charge|Eclipse:Shadow|Magnifying glass:Closer|DNA:Copy|Friction:Rub|Calculator:Buttons|Compass:Point|Graph:Axis",
  "Sports & games": "Chess:Patience|Basketball:Bounce|Soccer:Ninety|Bowling:Lane|Skateboard:Ramp|Swimming:Lap|Tennis:Love|Hide and seek:Count|Karate:Belt|Golf:Quiet|Surfing:Wait|Archery:Aim|Marathon:Wall|Dodgeball:Duck|Jenga:Careful|Monopoly:Argument|Trampoline:Up|Ice skating:Edge|Baseball:Diamond|Volleyball:Net|Yoga:Stretch|Boxing:Corner|Rock climbing:Grip|Table tennis:Paddle|Tug of war:Rope|Fishing:Quiet|Darts:Bullseye|Puzzle:Corner",
  Things: "Umbrella:Forget|Mirror:Face|Backpack:Heavy|Candle:Slow|Elevator:Awkward|Alarm clock:Hate|Toothbrush:Twice|Headphones:Ignore|Balloon:Fragile|Scissors:Pair|Pillow:Flip|Ladder:Luck|Suitcase:Zip|Sunglasses:Cool|Remote control:Lost|Vending machine:Stuck|Shopping cart:Wobble|Stapler:Click|Keyboard:Rows|Wallet:Pocket|Snow globe:Shake|Zipper:Teeth|Sock:Missing|Key:Turn|Fireworks:Wow|Diary:Private|Microwave:Beep|Mask:Hide",
};

/** Harder to work out from a few clues, for the mode where the imposter can win by guessing. */
const hardLists: typeof lists = {
  Food: "Saffron:Thread|Wasabi:Nose|Caviar:Fancy|Truffle:Dig|Sourdough:Starter|Tiramisu:Layers|Gelatin:Wobble|Artichoke:Heart|Kimchi:Jar|Nutmeg:Grate|Fondue:Dip|Molasses:Slow|Tapioca:Pearls|Paprika:Dust|Horseradish:Root",
  Animals: "Platypus:Odd|Narwhal:Point|Axolotl:Regrow|Pangolin:Scales|Mongoose:Quick|Lemur:Tail|Barnacle:Stuck|Tardigrade:Tough|Meerkat:Lookout|Wolverine:Fierce|Albatross:Glide|Stingray:Flat|Armadillo:Armor|Praying mantis:Arms|Salamander:Damp",
  Places: "Observatory:Dome|Catacombs:Below|Oil rig:Drill|Greenhouse:Humid|Embassy:Flag|Monastery:Silent|Quarry:Dig|Glacier:Slow|Shipyard:Hull|Courthouse:Order|Planetarium:Ceiling|Vineyard:Rows|Canyon:Layers|Power plant:Hum|Drawbridge:Lower",
  "Math & science": "Osmosis:Through|Catalyst:Faster|Entropy:Mess|Logarithm:Undo|Asymptote:Almost|Refraction:Bend|Isotope:Twin|Tangent:Touch|Enzyme:Helper|Derivative:Change|Semiconductor:Sometimes|Photosynthesis:Green|Supernova:Ending|Chromosome:Pairs|Momentum:Keep going|Hypotenuse:Longest",
  "Sports & games": "Fencing:Touch|Curling:Sweep|Decathlon:Many|Biathlon:Two|Pole vault:Over|Backgammon:Race|Sumo:Ring|Lacrosse:Stick|Parkour:City|Rowing:Together|Cricket:Over|Steeplechase:Water|Solitaire:Alone|Javelin:Far|Rugby:Scrum",
  Things: "Metronome:Steady|Periscope:Above|Hourglass:Turn|Thermostat:Argue|Sundial:Shadow|Typewriter:Click|Parachute:Trust|Harmonica:Breath|Chandelier:Hang|Stethoscope:Listen|Boomerang:Back|Kaleidoscope:Twist|Abacus:Beads|Gyroscope:Balance|Barometer:Weather",
};

export interface Secret { category: string; word: string; hint: string }
const read = (from: typeof lists): Secret[] => Object.entries(from).flatMap(([category, list]) => list.split("|").map((entry) => {
  const [word, hint] = entry.split(":");
  return { category, word, hint };
}));
export const secrets = read(lists), hardSecrets = read(hardLists);
export const categories = Object.keys(lists);
