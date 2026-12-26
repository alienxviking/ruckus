// Link Up's phrase list and chain maker (server only: the client never imports this).
// Every entry is a common two-word phrase or compound ("fire truck", "cheese cake"), first word
// then second. A chain walks these forward: FIRE → TRUCK → STOP → SIGN (fire truck, truck stop,
// stop sign). Hand-picked: everyday English an Indian college student would know.

const RAW = `
air bag, air base, air force, air line, air mail, air plane, air port, air show, air strike, air time, air hostess, air pressure, air quality
apple pie, apple juice
arm chair, arm rest, arm pit
art work, art gallery, art class
auto pilot, auto rickshaw
baby sitter, baby shower, baby food, baby boy
back door, back pack, back yard, back bone, back ground, back seat, back stage, back fire, back hand, back log, back pain, back up, back bench
ball game, ball park, ball room, ball point, ball boy
banana split, banana leaf
band stand, band width, band aid
bank account, bank holiday, bank note, bank robber, bank balance, bank loan
bar code, bar chart, bar graph
base ball, base camp, base line
bath room, bath tub, bath robe, bath towel
bed room, bed time, bed sheet, bed side, bed rock, bed bug
bench mark, bench press
birth day, birth place, birth mark, birth rate, birth date
birthday party, birthday cake, birthday gift
black board, black hole, black list, black mail, black market, black belt, black coffee, black magic, black sheep, black box, black money, black out, black tea, black pepper
blank cheque
blood bank, blood test, blood group, blood pressure, blood type, blood donor, blood sugar
blue print, blue berry, blue tooth, blue whale
board game, board room, board exam, board meeting
boat house, boat race
body guard, body building, body language, body weight, body clock
book shop, book store, book case, book mark, book shelf, book worm, book fair, book club, book cover
bottle cap, bottle neck, bottle opener
boy friend, boy band
brain storm, brain wash, brain power, brain drain, brain teaser
bread winner, bread crumbs
break fast, break down, break through, break up, break time
brick wall
bus stop, bus station, bus driver, bus fare, bus ticket, bus stand, bus route
butter fly, butter milk, butter chicken, butter knife, butter cup
cake walk, cake shop
camp fire, camp site
candy floss, candy bar
car park, car pool, car wash, car seat, car loan
card board, card game
case study
cat walk, cat fish, cat nap
cell phone
chain reaction, chain saw
chair man
charge sheet
cheese cake, cheese burger
cheque book
chicken soup, chicken curry, chicken pox, chicken wings
chocolate cake, chocolate chip, chocolate bar
city bus, city life
class room, class mate, class test, class teacher, class monitor
clock tower, clock wise, clock work
cloud burst, cloud storage
coconut water, coconut oil, coconut tree
code word, code name
coffee shop, coffee table, coffee mug, coffee break, coffee bean
cold drink, cold coffee, cold war, cold storage, cold wave
college fest, college student
computer science, computer game, computer virus
cook book
corn flakes, corn field, corn flour
cotton candy
count down
court case, court order
cream cheese, cream biscuit
credit card, credit score
cricket bat, cricket ball, cricket match, cricket team, cricket ground
cross word, cross road, cross fire
cup board, cup cake
curry leaves
dance floor, dance party, dance class
dark room, dark horse, dark side, dark chocolate, dark web
data base, data entry, data pack
day light, day time, day dream, day break, day care
dead line, dead end, dead lock
dining table, dining room
dinner table, dinner party, dinner time
dish washer
dog house
door bell, door step, door way, door knob, door mat
down town, down load, down hill, down fall, down stairs, down pour, down side, down time
dream team, dream job, dream world
drive way
drum stick, drum roll
dust bin, dust storm, dust pan
ear ring, ear phone, ear drum, ear wax, ear plug
earth quake, earth worm
egg shell, egg plant, egg roll, egg curry
eye ball, eye brow, eye lash, eye lid, eye sight, eye witness, eye liner, eye contact
face mask, face wash, face value, face pack
fair play
family tree, family name, family doctor, family photo
fan base, fan club, fan mail
farm house, farm land
fast food, fast lane, fast track, fast bowler, fast forward
field trip
film star, film maker, film festival
finger print, finger nail, finger chips, finger tip
fire truck, fire place, fire works, fire wall, fire alarm, fire man, fire fighter, fire brigade, fire station, fire fly, fire wood, fire drill, fire exit, fire ball, fire cracker, fire power, fire proof
first aid, first class, first floor, first name, first prize
fish bowl, fish market, fish tank, fish curry, fish fry, fish net
fishing rod, fishing boat, fishing net
flash light, flash back, flash card, flash flood
flower pot, flower bed, flower shop
fly over
food court, food chain, food truck, food stall
foot ball, foot print, foot path, foot step, foot note, foot wear, foot bridge
free kick, free time, free fall, free hit
friend ship, friend circle, friend request
fruit juice, fruit salad
game show, game plan, game over, game changer
gift card, gift shop, gift wrap
girl friend, girl power
goal keeper, goal post, goal kick
gold medal, gold fish, gold mine, gold coin, gold rush
grand father, grand mother, grand son, grand child, grand slam
green house, green tea, green card, green room, green light, green chilli, green peas
ground floor, ground water, ground nut, ground staff
group chat, group study, group photo, group stage
hair cut, hair style, hair dryer, hair band, hair brush, hair oil, hair spray
half time, half way, half day, half price
hall ticket, hall way, hall mark
hand bag, hand shake, hand book, hand writing, hand made, hand cuffs, hand ball, hand brake, hand rail
head ache, head light, head line, head master, head phones, head band, head start, head count, head office
heart beat, heart attack, heart break, heart burn
high way, high school, high light, high court, high tide, high jump
hill station, hill top
home work, home town, home made, home page, home land, home loan, home sick, home ground, home run
honey bee, honey moon, honey comb
horse power, horse race, horse shoe, horse riding
hostel warden
hot dog, hot spot, hot water, hot chocolate, hot seat
house work, house wife, house boat, house party, house hold, house keeping
ice cream, ice cube, ice skating, ice age, ice hockey
income tax
internet cafe
jet lag, jet ski, jet engine
key board, key chain, key hole, key ring, key word, key note
kick off, kick start
kitchen sink
lab coat
land mark, land lord, land slide, land line, land mine
lap top
law suit, law school
lecture hall
lemon juice, lemon tea, lemon rice
letter box, letter head
life style, life time, life boat, life guard, life jacket, life line, life span, life cycle
light house, light weight, light bulb, light year, light switch, light show
lip stick, lip balm, lip sync
love story, love letter, love marriage
lunch box, lunch break, lunch time
mail box, mail man
main road, main gate, main course
man power, man hole, man kind
mango shake, mango juice, mango tree
market place, market value, market share
master mind, master piece, master key, master plan, master class
match box, match stick, match point, match day
meeting room, meeting point
metro station, metro card, metro city
milk shake, milk man, milk powder
mind set, mind game
mobile phone, mobile number, mobile data, mobile app
money plant, money order
moon light, moon walk
morning walk, morning show
mosquito net, mosquito coil
mother tongue, mother land, mother board
motor bike, motor cycle
mouse pad, mouse trap
mouth wash, mouth organ
movie star, movie theatre, movie ticket, movie night
nail polish, nail cutter, nail art, nail file
name plate, name tag
neck lace, neck tie
net banking, net worth
news paper, news reader, news channel
night club, night mare, night shift, night life, night time, night sky, night owl
note book, note pad
number plate
orange juice
paint brush
pan cake
paper work, paper weight, paper plane, paper bag, paper cut, paper clip, paper boat, paper towel
park bench
pass word, pass port, pass book
pay day, pay slip
pen drive, pen friend
pencil box
pepper spray
phone call, phone number, phone case
photo frame, photo copy, photo shoot
pillow cover, pillow fight
pin code, pin point
play ground, play time, play list, play school, play mate
pocket money, pocket knife
point blank
police station, police man, police car
pop corn, pop star, pop music
post office, post man, post card, post box
pot hole, pot luck
potato chips
power cut, power bank, power point, power house, power plant, power play, power nap
pressure cooker
price tag, price list
race car, race course, race track
railway station, railway track, railway line, railway crossing
rain bow, rain coat, rain drop, rain fall, rain water, rain forest, rain check
red carpet, red card, red light, red wine, red alert
remote control
ring tone, ring road, ring master
river bank, river side, river bed
road trip, road side, road block, road map, road rage, road show
rock star, rock band, rock music, rock bottom
rocket science, rocket launch
roller coaster
room mate, room service
rose water
round trip, round table
rush hour
safety pin
salt water
sand castle, sand paper, sand storm, sand box
school bus, school bag, school uniform
science fiction, science fair, science lab
screen shot, screen time, screen saver
sea food, sea shore, sea side, sea shell, sea horse, sea weed, sea level, sea water, sea breeze
seat belt
second hand, second half
service charge
shoe lace, shoe box, shoe rack
shop keeper
shopping mall, shopping list, shopping bag, shopping cart
short cut, short film, short story, short circuit
shot put
show time, show case, show room, show off, show stopper
side walk, side effect, side kick, side dish
sign language, sign post
silver medal, silver screen
sky line, sky scraper, sky diving, sky blue
slide show
snow ball, snow man, snow fall, snow flake, snow storm
soap opera
social media, social work
soft drink, soft ware, soft toy, soft spot
space ship, space station, space bar
spot light
spring roll, spring time
star fish
station master
step mother, step father, step brother
stop sign, stop watch
story book, story line, story teller
street light, street food, street dog, street smart
student life, student union
study table, study room, study group, study tour
sugar cane, sugar cube, sugar free
suit case
summer camp, summer holiday, summer vacation
sun light, sun rise, sun set, sun flower, sun glasses, sun burn, sun shine, sun screen
super market, super star, super hero, super power
sweet corn, sweet heart, sweet dish, sweet shop, sweet potato
swimming pool
switch board
table tennis, table cloth, table spoon, table fan, table lamp
tea cup, tea pot, tea spoon, tea bag, tea time, tea stall, tea party, tea break
team work, team mate, team player, team spirit, team leader
tennis ball, tennis court, tennis racket
test match, test tube, test drive, test paper
thunder storm, thunder bolt
tie break
tiffin box
time table, time zone, time pass, time line, time machine, time bomb, time limit, time out
toe nail
tongue twister
tooth brush, tooth paste, tooth pick, tooth ache, tooth fairy
town hall, town ship
track suit, track record
traffic jam, traffic light, traffic police, traffic signal
train station, train ticket
tree house
truck stop, truck driver
tube light, tube well
under water, under ground, under wear, under line, under dog
video game, video call, video clip
wall paper, wall clock
war zone, war ship
wash room, wash basin
washing machine
watch man, watch tower, watch dog
water fall, water melon, water bottle, water proof, water park, water tank, water slide, water colour, water level
weather report, weather forecast
web site, web page, web series, web cam
wedding cake, wedding card, wedding dress, wedding ring
week end, week day
wheel chair
white board, white wash, white paper, white collar, white noise
wicket keeper
wild life, wild card, wild fire
wind mill, wind shield, wind chime
window seat, window shopping, window pane
wood pecker
word play
work shop, work place, work load, work out, work book
world cup, world war, world record, world map, world class
year book
yellow card
zebra crossing
tank top, top secret, secret agent, pool table, pool party, level crossing, bean bag, lamp post, date sheet
nut cracker, mark sheet, check post, check list, check mate, check point, alarm clock, prize money, start up, jump rope, rope way
run way, run out, hockey stick, engine oil, engine room, oil painting, box office, office boy, cycle rickshaw, weight lifting, weight loss
gate pass, share market, bike ride, organ donor, ticket counter, club house, clip board, frame work, copy paste, copy right, right hand
cover page, cover letter, cover story, cover drive, music video, control room, control panel, launch pad, circuit board, ware house
toy train, roll number, roll call, smart phone, smart watch, smart card, machine learning, fairy tale, fairy lights, ship wreck, ship yard
report card, dress code, full stop, full moon, full time, full form, part time, long jump, long drive, long distance
drawing room, drawing board, living room, waiting room, waiting list, sleeping bag, boarding pass, boarding school, parking lot
driving licence, driving test, shooting star, walking stick, cooking oil, cooking gas, gas cylinder, gas stove
account number, account holder, age group, age limit, age gap, app store, balance sheet, beat box, bee hive, bee sting
bell boy, bell pepper, bell tower, belt buckle, bin bag, block buster, block chain, block party, bomb shell, bomb squad, bomb blast
bone marrow, bone china, bone dry, bottom line, bow tie, brake light, brake pedal, brake fluid, brother hood, brush stroke
bug fix, bug report, bug spray, building block, building site, burger bun, burn out, call centre, call back, call log, call sign
cane sugar, care taker, care package, care home, carpet area, cart wheel, chart paper, chart buster, chat room, chat box, chat show, chat bot
child hood, child care, child labour, child star, chilli paneer, chilli chicken, chilli powder, chilli flakes, chip set, cloth bag
coat hanger, coin toss, coin box, collar bone, colour blind, colour code, colour scheme, colour pencil
contact lens, contact number, contact list, counter attack, counter part, course work, course book, distance learning, distance education
donor card, drain pipe, drill bit, drill machine, driver seat, drop box, drop down, end game, end point, end user, end result, end credits
entry fee, entry pass, entry gate, entry level, exam hall, exam paper, exam centre, exam fever, exam season, exit gate, exit poll, exit door
fall back, fall guy, father figure, father land, father hood, festival season, fight club, fight scene, fighter jet, fighter pilot
file name, file size, file manager, flood light, flood gate, flood water, floor plan, floor mat, floor lamp, force field
forest fire, forest ranger, fry pan, graph paper, guard rail, guard dog, guard room, hero worship
hit list, hit man, hit song, hit wicket, holiday home, holiday season, holiday homework, hour hand, hour glass, jacket potato, jam session
job offer, job interview, job market, juice box, language barrier, language lab, leader board, leader ship
learning curve, lights out, line up, line judge, line manager, line drawing, load shedding, loan shark, loan amount
lock down, lock screen, lock smith, log book, log in, log out, magic trick, magic show, magic wand, magic number, mall road
marriage hall, marriage proposal, medal tally, media house, media coverage, mill stone, mine field, monitor lizard
mug shot, nap time, noise pollution, off day, off side, off season, off line, opera house, order form, order number, over time
pad lock, page number, pain killer, pain relief, party hall, party time, party mood, party animal, path finder
pick up, pick pocket, pick axe, pie chart, pilot project, pilot episode, pit stop, place holder, plane ticket, plane crash, plant pot
plug point, press release, press club, press card, print out, print shop, proof reading
quality time, quality check, quality control, rate card, rate list, reaction time, record player, record label, record holder, record book
rest house, rest room, rest day, rice cooker, rice bowl, rice field, rice plate, rickshaw puller, rickshaw ride, route map
salad bowl, salad dressing, saw dust, saw mill, score board, score card, set back, set piece, sheep dog, sheet music, shelf life, shell fish
shift key, shoot out, shore line, shower gel, shower head, shower cap, sick leave, sick bay, sick note, sight seeing, signal strength
site map, site visit, skating rink, ski resort, ski lift, slam dunk, slam book, soup kitchen, soup bowl, soup spoon, spirit level
split screen, split second, split ends, spoon feed, spray paint, spray bottle, stage fright, stage show, stage name, stage door
stand up, stand point, stand by, stick figure, storage space, storage room, storm cloud, storm drain, storm water, stove top
strike rate, strike force, style statement, tag line, tax payer, tax return, tax free, tax bracket, teacher training
theatre group, theatre artist, tone deaf, tour guide, tour package, tour bus, trap door, type writer, union territory, union budget, union leader
value addition, value pack, walk way, wave length, wax museum, wax paper, way out, well being, well wisher, whale shark
wine glass, wine shop, witness box, witness stand, worm hole, writing desk, writing pad, writing skills, yard stick
hot air, fresh air, open air, mid air, pine apple, custard apple, big apple, fire arm, cry baby, sun bath, bubble bath, steam bath, blood bath
child birth, pitch black, jet black, bad blood, cold blood, fresh blood, bird brain, garlic bread, brown bread, white bread
peanut butter, garlic butter, white butter, fat cat, wild cat, copy cat, tom cat, prison cell, fuel cell, solar cell, jail cell
rain cloud, dark cloud, word cloud, tender coconut, common cold, ice cold, stone cold, junior college, medical college
super computer, home cooking, extra credit, tax credit, gully cricket, street cricket, test cricket, box cricket, red cross
rain dance, belly dance, folk dance, war dance, tap dance, break dance, street dance, pitch dark, brain dead, drop dead, fine dining
drink driving, rash driving, gold dust, star dust, house dust, inner ear, planet earth, easter egg, boiled egg, golden egg, nest egg
black eye, private eye, red eye, evil eye, naked eye, third eye, poker face, baby face, straight face, brave face, smiley face, clock face
joint family, royal family, host family, nuclear family, wind farm, fish farm, solar farm, dairy farm, poultry farm
fish finger, lady finger, butter finger, middle finger, index finger, ring finger, fly fishing, news flash, camera flash
big foot, bare foot, flat foot, dragon fruit, star fruit, passion fruit, jack fruit, dry fruit, house full, hand full
cover girl, flower girl, birthday girl, school girl, cow girl, own goal, field goal, life goal, end goal
white gold, rose gold, black gold, solid gold, sea green, bottle green, ever green, body hair, horse hair
sky high, knee high, junior high, nursing home, mobile home, second home, wild honey, boys hostel, girls hostel, youth hostel
red hot, black ice, dry ice, thin ice, net income, extra income, passive income, private jet, water jet, jumbo jet
open kitchen, cloud kitchen, victory lap, last lap, by law, family law, martial law, in law, guest lecture
upper lip, lower lip, city living, life long, day long, year long, week long, true love, puppy love, first love, self love, tough love
packed lunch, working lunch, free lunch, school lunch, water main, raw mango, good morning, early morning, sunday morning, monday morning
electric motor, field mouse, computer mouse, church mouse, wireless mouse, big mouth, loud mouth, river mouth, dry mouth
horror movie, action movie, home movie, bad news, good news, fake news, breaking news, local news, blood orange
face paint, oil paint, wall paint, war paint, free parking, paid parking, valet parking, spare part, body part
sick pay, back pay, equal pay, fountain pen, ball pen, gel pen, sketch pen, felt pen, pig pen, lead pencil, eyebrow pencil
neck pillow, travel pillow, back pocket, hip pocket, air pocket, side pocket, soda pop, paper rocket
acid rain, heavy rain, monsoon rain, blood red, cherry red, brick red, paint roller, high roller, steam roller, hair roller
red rose, desert rose, wild rose, all round, year round, first round, final round
road safety, fire safety, child safety, food safety, rock salt, sea salt, black salt, table salt, bath salt
quick sand, white sand, beach sand, deep sea, open sea, red sea, dead sea, black sea, arabian sea, nano second
sterling silver, quick silver, fresh snow, first snow, bath soap, liquid soap, hand soap, washing soap, anti social
outer space, open space, parking space, head space, work space, breathing space, hot spring
high street, main street, wall street, side street, food street, mid summer, morning sun, rising sun, setting sun, bitter sweet
big toe, tip toe, little toe, heavy traffic, air traffic, road traffic, web traffic, sleep walking, power walking, brisk walking
car washing, hand washing, bad weather, fair weather, cold weather, court wedding, white wedding, beach wedding
fashion week, work week, last week, next week, steering wheel, big wheel, fifth wheel, spare wheel, ferris wheel
snow white, off white, egg white, pearl white, sticky wicket, tail wind, head wind, trade wind, second wind, cross wind
shop window, rear window, side window, french window, bay window, time window, car window, lemon yellow, mustard yellow, canary yellow
masala chai, masala dosa, garam masala, tikka masala, chicken tikka, paneer tikka, butter naan, garlic naan
paper dosa, pani puri, bhel puri, sev puri, vada pav, pav bhaji, dal makhani, dal rice, dal fry, chai break, chai time, chai wala
filter coffee, aloo paratha, aloo tikki, gulab jamun
leg spin, off spin, spin bowler, no ball, leg bye
super over, last over, maiden over, run rate, run chase, master card, master chef
animal planet, animal lover, animal kingdom, animal rights
area code, area manager
barrier reef
bat man
bit coin, bit rate
blast off, blast furnace
blind spot, blind date, blind fold
bowler hat
bridge course
budget hotel, budget airline, budget phone
bun maska
centre stage, centre point, centre table
china town
chips packet
cooker whistle
crash course, crash landing, crash test, crash diet
curve ball
cut off, cut out, cut throat
desk top, desk job, desk lamp
diving board
dosa batter
dressing table
education loan, education system
fee receipt, fee structure
feed back
figure skating, figure head
flour mill
forward slash
gap year
glass house, glass door, glass ceiling
guide book, guide line
hold up
interview panel, interview call
killer whale, killer app, killer instinct
knife edge, knife point
labour day, labour market
leave letter
lens cap
licence plate
lift off
mood swings, mood board
offer letter, offer price
out door, out side, out field, out put, out line, out look, out come, out fit, out break
package deal, package tour
pedal boat
pipe line, pipe dream
project manager, project report, project work
reading glasses, reading list
release date
relief fund, relief camp
result day
return ticket, return gift, return journey
ride share
season ticket, season finale
shark tank
song book, song bird
sting operation
tally marks
training session, training camp
trick question, trick shot
up date, up load, up grade, up stairs, up hill, up set
user name, user manual
wrap up
raw banana
sea beach, sea sick
beer belly
pot belly
early bird
love bird, love life
black bird, black jack
jail bird
happy birthday
dead body
hard boiled, hard working
record breaking
ground breaking
red brick, red planet, red chilli
golden brown
soap bubble
speech bubble
thought bubble
security camera
action camera
digital camera
holy cow
cash cow, cash back, cash flow, cash counter, cash prize
sacred cow
battle cry
war cry
chana dal
moong dal
knee deep, knee joint
skin deep, skin rash
body fat
belly fat
water filter, water fountain, water tap, water supply
coffee filter
air filter, air travel
semi final
cup final
parking fine
late fine
farm fresh
jet fuel, jet set
rocket fuel
chief guest
house guest
union jack
hip joint
pizza joint
first lady
empty nest
wide open
jam packed
post paid
guinea pig
cricket pitch
sales pitch
heat rash
my self
your self
it self
deep sleep
beauty sleep
baking soda
lime soda, lime juice, lime light
rock solid, rock garden, rock climbing
power steering
pony tail
free trade
fair trade
time travel
space travel
medu vada
star light
fire work
eye drops
ear phones
hair clip
pass mark
text book, text message
school trip
college canteen
phone cover, phone charger
match fixing, match winner
silver spoon
ice berg
tomato ketchup, tomato soup
masala papad
dog food, dog show
bike race
train journey
hot line
green signal
white house
day off
night out
year end
mind map, mind reader
word game, word limit
game night
party popper
movie hall
film city
music system
radio station, radio jockey
news anchor
full marks
half moon
top up, top floor, top score
side road
over coat, over load, over size, over take, over night
group project
gas station
kitchen table, kitchen garden
fan following
wall painting
door man
bell bottom
window sill
seat number
gate keeper
taxi driver, taxi stand
police van, police officer
work station
shop lifting
market price
money bag
punch line, punch bag
shot gun
gun shot, gun fire, gun point
face book
potato wedges
curd rice
fork lift
off shore
spin off
slow motion
motion sickness, motion picture
picture perfect
goal line
net practice
drive through
ticket window
mango pickle, mango season
pickle jar
tree top
top gun
monkey business, monkey cap
coconut chutney
chutney sandwich
sandwich maker
space suit
case file, case law
file cabinet
name sake
plate glass
glass jar
cloud nine
paint ball
stroke play
play boy, play store, play date
ground level
floor manager
level best
best friend, best seller, best man
friend zone
zone out
request letter
head lice
cricket stadium
toy car, toy shop
car horn, car key, car race, car chase
horn bill
bill payment
desk mate
chalk piece, chalk dust
dust jacket
potato salad
bowl over
sugar rush
cane juice
hand pump
pump house
boat club
club sandwich
free fire, free ride, free style
start line
style icon
flash mob
flood plain
plain paper, plain rice
field day, field work
trip wire
day pass
pass out
spice market, spice box
silk saree, silk route, silk road
saree shop
pointer finger
tip top
shop owner
owner ship
stick man
kind hearted
heart throb
food coma, food poisoning
court yard, court martial
chain mail, chain smoker
mail order
form filling
glow worm, glow stick
ginger tea, ginger bread
bread pakora, bread omelette, bread butter
omelette pav
butter scotch
scotch tape
tape measure, tape recorder
label maker
blood moon
moon cake
cake pop
pop up
up front
front door, front page, front seat, front row, front line
row boat
desi ghee, desi girl, desi boy
ghee rice
idli sambar, idli batter
sambar rice
rasam rice
kulfi stick
samosa chaat, samosa pav
chaat masala
masala chips
pot roast
chicken biryani, chicken roll
roll over
sign up
in box, in side, in come, in put, in sight
come back
back bencher
tax slab
rent agreement, rent free
hostel fees, hostel mess
mess food, mess bill
canteen food
fees receipt
semester exam, semester break
break even
even number
viva voce
lab report, lab partner
partner ship
topper list
coaching class, coaching centre
centre court
law firm
for ever
dum aloo, dum biryani
jeera aloo, jeera rice
aloo samosa, aloo chaat, aloo gobi, aloo methi
share auto
auto stand, auto driver
dance battle
rap battle
sleeping beauty
natural beauty
ginger beer
root beer, root canal
hard cash, hard ware
petty cash
police chief
army chief
head cook, head coach
pure cotton, pure silk, pure gold, pure veg
sweet curd, sweet lime, sweet lassi, sweet tooth
fruit custard, fruit punch, fruit basket, fruit stall
family dinner, family drama
team dinner, team lead, team jersey
farewell dinner, farewell party, farewell speech
dragon fly
high fashion, high tension, high profile, high speed, high tech, high drama, high energy
fast fashion, fast bowling, fast charging
pitch fork
after glow, after thought, after noon
feel good
rock hard
summer heat
body heat
hip hop
party host
rava idli, rava dosa
malai kulfi, malai kofta
pencil lead, pencil sharpener
chicken leg, chicken momo, chicken kebab, chicken cutlet, chicken burger, chicken lollipop
honey mustard
cheese pizza, cheese slice, cheese toast, cheese sandwich
veg pizza, veg thali, veg noodles, veg momo, veg pulao, veg biryani, veg cutlet, veg burger, veg sandwich
laser pointer, laser printer
car radio, car battery, car insurance
fm radio
tomato rasam, tomato sauce, tomato chutney
tv remote, tv show, tv serial, tv channel
ac remote, ac coach, ac bus
house rent, house fly
room rent, room heater
job security, job search
food security, food delivery
odd semester
even semester
goal setting
movie shooting, movie poster
film shooting, film poster
rough sketch
dry skin, dry cough
oily skin
free speech, free period, free wifi
victory speech
full steam, full speed, full volume
bar tender
plain text
second thought
cherry tomato
class topper, class notes, class average
school topper, school crush, school tiffin
world wide, world peace
nation wide
airline ticket
biscuit packet
business class, business plan, business trip
cabinet minister
ceiling fan
charger cable
deal breaker
diet plan, diet chart
filling station
flow chart
fund raiser
garden party
hat trick
hotel lobby
ketchup bottle
landing page
operation theatre
payment gateway
practice match, practice session
question paper, question bank, question mark
store manager
supply chain
take away, take off, take over
whistle blower
cable car, cable tv
chief minister
prime minister
square root, square feet
smart tv, smart casual
colour tv
serial killer, serial number
paneer roll, paneer pakora, paneer pizza, paneer bhurji
shahi paneer
palak paneer
matar paneer
kadai paneer, kadai chicken
chana masala
chole bhature, chole kulche, chole chawal
dal chawal
rajma chawal, rajma rice
mango lassi
hakka noodles
egg noodles, egg bhurji, egg yolk
fried rice, fried chicken, fried egg
deep fried
pan fried
momo stall
tandoori roti, tandoori chicken
rumali roti
roti maker, roti sabzi
sabzi mandi
seekh kebab
carrot halwa, carrot cake, carrot juice
gajar halwa
suji halwa
moong halwa
onion rings, onion dosa, onion pakora, onion raita
red onion, red sauce
spring onion
cutting chai
kulhad chai
chai patti
soy sauce
chilli sauce
hot sauce
sauce bottle, sauce pan
frying pan
curry powder
electric kettle, electric scooter, electric shock
tea kettle, tea estate
tawa pulao
mixed veg, mixed fruit
non veg
mutton curry, mutton biryani
prawn curry
tiger prawn, tiger reserve
french toast
butter toast, butter paper
masala toast
bread jam, bread slice
hostel life, hostel food, hostel wifi
college library, college campus, college crush
public library
library fine
lecture notes
placement season, placement cell
campus placement, campus life, campus tour
senior citizen
doubt session, doubt class
tuition fees, tuition class
home tuition, home delivery, home address, home gym, home stay, home baking, home screen
notice period
short notice
grace period, grace marks
saving grace
bunk bed
bucket list, bucket bath
water bucket, water cooler, water heater, water mark, water sports
ice bucket, ice breaker, ice candy
steam iron
iron rod
cast iron
wifi password
battery life, battery low
phone battery, phone stand
touch screen, touch pad, touch wood
final touch, final year, final exam
status bar, status symbol
social status, social network
real life, real estate, real hero, real leather
estate agent
online class, online shopping, online payment, online exam, online gaming, online dating
leather wallet, leather jacket, leather bag, leather strap
fake leather, fake profile
laptop bag, laptop charger
gaming laptop
mobile gaming, mobile network, mobile recharge, mobile internet
search engine, search bar
voice search, voice note, voice call, voice message, voice over
inner voice, inner peace
photo album, photo booth
album cover
loud speaker
guest speaker
speaker phone
bluetooth speaker
network issue
recharge plan
coupon code
discount coupon
student discount, student visa
flash sale
clearance sale
sale price
delivery date, delivery address
email address, email id
address proof
id proof
cricket kit
kit bag
tool kit
sleeper coach, sleeper class, sleeper bus
bowling alley
spin bowling
alley cat
batting order, batting average
penalty kick, penalty corner
corner kick, corner shop, corner stone
street corner
badminton court, badminton racket
chess club
gym bag, gym trainer
personal trainer
yoga mat, yoga class
power yoga, power tool, power saver
half marathon, half century
marathon runner
front runner, front bench
fitness band
physical fitness
control freak
freak show
protein shake, protein bar, protein powder
mountain bike, mountain range
price range, price hike
lake side, lake view
sea view, sea lion
rear view
beach party
grass hopper
lemon grass, lemon soda, lemon pickle
bird watching, bird cage, bird nest
rib cage
white tiger, white elephant, white sauce
peacock feather, peacock blue
feather weight
winter break, winter jacket, winter vacation
fridge magnet
mini fridge, mini bus, mini series
sofa set, sofa bed, sofa cover, sofa cushion
shower curtain
curtain rod, curtain call
mirror image
side mirror, side berth
roof top
sun roof, sun stroke
tin roof
air cooler
mixer grinder
coffee grinder
stainless steel
steel bottle
platform ticket, platform number
railway platform
upper berth
lower berth
luggage bag, luggage rack, luggage trolley
hand luggage, hand over
flight ticket, flight mode, flight attendant
first flight, first cousin
silent mode
dark mode
beast mode
tourist visa, tourist spot, tourist trap
visa interview
foreign trip
toll plaza, toll booth, toll free
petrol pump, petrol price
diesel engine
flat tyre
spare tyre
tyre puncture
bike helmet
cab driver, cab ride
taxi cab
salary slip, salary hike
monthly salary
casual leave
paid leave
sales target
target audience
stress buster, stress ball
exam stress, exam duty
work stress, work culture
stage fear
secret crush, secret society
crocodile tears
happy tears
mid night
night fall, night canteen, night bus, night market, night lamp, night suit, night dress, night duty, night watch
every day
news letter
basket ball
shopping basket, shopping trolley
volley ball
lady bug
gold smith
sleep over, sleep mode, sleep cycle
hang over
cliff hanger
left over, left hand
turn over
make over
push cart, push button
panic button, panic attack
belly button
button mushroom
mushroom soup, mushroom cloud
ration shop
medical store
general store, general knowledge
bus pass, bus conductor
late night
spam call, spam mail, spam folder
biryani masala
chase scene
cylinder booking
split ac
window ac
ever after
give away
far away
polling booth
circuit breaker
cold feet
bare feet
kebab roll
straw berry, straw hat
drinking straw
paper straw, paper kite, paper napkin
answer key
right answer
wrong answer, wrong number, wrong side
profile picture
low profile, low volume
dating app
speed dating, speed breaker, speed limit
top speed
internet speed
milk chocolate, milk packet
soda water
cough syrup, cough drops
sugar syrup, sugar candy
hospital bed, hospital bill
private hospital
eye clinic
dental clinic, dental floss, dental care
health care, health insurance, health drink
mental health, mental block, mental maths
life insurance, life saver
insurance policy
privacy policy
policy maker
server down
memory lane, memory loss
muscle memory, muscle pull
drone shot, drone camera
printer ink
ink pen, ink bottle
pen stand, pen pal
xerox shop, xerox copy
cultural fest, cultural night
tech fest, tech support, tech giant
customer support, customer care
support staff
debate club
quiz master, quiz night, quiz show
pop quiz, pop culture
drama club, drama queen
beauty queen
queen bee, queen size
king size, king cobra
batch mate, batch topper
seminar hall
snack bar
evening snack, evening walk, evening show
good evening
missed call
trend setter
viral video, viral fever
temple town, temple bell
morning prayer, morning assembly, morning dew
prayer hall
kurta pyjama
cotton kurta
pyjama party
blue jeans
denim jacket
formal shirt, formal wear, formal dress
shirt button
perfume bottle
shampoo bottle
catch phrase
relay race
skate park
dew drop
smoke alarm, smoke break, smoke screen
ocean view, ocean floor
jungle safari
concrete jungle
safari park
stone age
lotus pond
branch manager
energy drink
solar energy, solar eclipse
joy ride
fun fact, fun fair
fact check
trust fund
culture shock
surprise party, surprise test
birthday surprise, birthday wish
client meeting
joining bonus, joining date, joining letter
bonus round
remote work
boondi raita, boondi ladoo
dahi puri, dahi vada
papdi chaat
banana chips, banana shake
almond milk, almond oil
aisle seat
cushion cover
trash bin, trash talk
small talk
pep talk
talk show
garbage truck
microwave oven
rain storm
sand stone
lime stone
mile stone
extra mile, extra cheese
wish list
self study, self control, self defence, self respect, self made
sandal wood
kitchen ware
pizza dough, pizza party, pizza slice
dough nut
nut shell
grape juice, grape fruit
musk melon
goose berry, goose bumps
dj night
karaoke night
cake cutting
dumb charades
card trick
shock wave
heat wave, heat stroke
brain wave
web server
game server
grilled sandwich, grilled chicken, grilled cheese
pasta sauce
screen guard
back cover
data plan
charging cable
volume button
last bench
sports day, sports meet, sports car
annual day, annual function
function hall
alumni meet
degree college
vice principal, vice captain
local train
kite flying, kite festival
flying fish, flying kiss, flying squad
housing society, housing loan
lift button
vegetable market, vegetable oil
jersey number
cheer leader
boxing ring
kick boxing
karate class
lunar eclipse
climate change
loose change
plastic bag, plastic bottle, plastic chair
recycle bin
cousin brother, cousin sister
big sister
attitude problem
maths problem, maths teacher, maths exam
problem solving
chemistry lab
physics lab, physics teacher
history teacher
gobi paratha
methi paratha
ferry ride
camel ride, camel safari
elephant ride
bubble wrap, bubble tea, bubble gum
chewing gum
rubber band, rubber stamp
stamp paper, stamp duty
duty free
heavy duty
super glue
glue gun
marker pen
permanent marker
master stroke
bullet proof, bullet train
fool proof
set dosa
idli vada
puri bhaji
baby corn
green salad, green chutney
mint chutney, mint leaves
pepper mint
instant coffee, instant noodles
quick reply
passport photo
lab exam, lab viva, lab record
practical exam, practical file
juice centre
napkin holder
tissue paper
wet tissue
watch strap
cycle stand
mic check, mic drop
open mic
`;

/** Every phrase, "first second", in list order. */
export const PAIRS: string[] = RAW.split(/[\n,]/)
  .map((s) => s.trim().replace(/\s+/g, " "))
  .filter(Boolean);

// ---------- the graph (built once at module load; never stored in game state) ----------

const OUT = new Map<string, string[]>();
const IN = new Map<string, string[]>();
const EDGES = new Set<string>();
for (const p of PAIRS) {
  const [a, b] = p.split(" ");
  if (EDGES.has(p)) continue;
  EDGES.add(p);
  if (!OUT.has(a)) OUT.set(a, []);
  if (!IN.has(b)) IN.set(b, []);
  OUT.get(a)!.push(b);
  IN.get(b)!.push(a);
}
/** Words in the graph, sorted (a stable order keeps chain making deterministic). */
export const WORDS: string[] = [...new Set([...OUT.keys(), ...IN.keys()])].sort();
const STARTS = [...OUT.keys()].sort();

/** True when "a b" is one of our phrases. */
export function linked(a: string, b: string): boolean {
  return EDGES.has(`${a} ${b}`);
}

export function nextWords(a: string): readonly string[] {
  return OUT.get(a) ?? [];
}

export function prevWords(b: string): readonly string[] {
  return IN.get(b) ?? [];
}

/** Every word x with both "prev x" and "x next" in the list. */
export function between(prev: string, next: string): string[] {
  return nextWords(prev).filter((x) => linked(x, next));
}

/**
 * Is the hidden word at `i` (not the first or last) fair? It must be the only word that
 * links both neighbours, and (solving top to bottom you only know the word above) the only
 * word after its predecessor with that first letter and length.
 */
export function fairAt(words: string[], i: number): boolean {
  const prev = words[i - 1];
  const w = words[i];
  const next = words[i + 1];
  const both = between(prev, next);
  if (both.length !== 1 || both[0] !== w) return false;
  const lookalikes = nextWords(prev).filter((x) => x.length === w.length && x[0] === w[0]);
  return lookalikes.length === 1;
}

function pickFrom<T>(arr: readonly T[], random: () => number): T {
  return arr[Math.floor(random() * arr.length) % arr.length];
}

/** Picks a next word, favouring ones few phrases lead into, so the big hubs don't hog every chain. */
function pickNext(arr: readonly string[], random: () => number): string {
  const weights = arr.map((x) => 1 / Math.sqrt(prevWords(x).length));
  let r = random() * weights.reduce((t, w) => t + w, 0);
  for (let i = 0; i < arr.length; i++) if ((r -= weights[i]) < 0) return arr[i];
  return arr[arr.length - 1];
}

/** One random walk of `length` words, or null when it runs into a dead end or an unfair word. */
function walk(random: () => number, length: number, avoid: ReadonlySet<string>): string[] | null {
  const words = [pickFrom(STARTS, random)];
  if (avoid.has(words[0])) return null;
  while (words.length < length) {
    const cur = words[words.length - 1];
    const options = nextWords(cur).filter((x) => !words.includes(x) && !avoid.has(x));
    // The last word needs no way on; every other word must lead somewhere.
    const pool = words.length === length - 1 ? options : options.filter((x) => nextWords(x).length > 0);
    if (!pool.length) return null;
    words.push(pickNext(pool, random));
    // Now that the word before has both neighbours, check it.
    if (words.length >= 3 && !fairAt(words, words.length - 2)) return null;
  }
  return words;
}

/**
 * A chain of `length` words (or a shorter one if that many fails), made only from `random`.
 * Every neighbouring pair is a phrase, no word repeats, and every hidden (middle) word is the
 * only one that fits. Words in `avoid` (used by earlier chains this game) are skipped.
 */
export function generateChain(random: () => number, length: number, avoid: ReadonlySet<string> = new Set()): string[] {
  for (let len = length; len >= 3; len--) {
    for (let attempt = 0; attempt < 3000; attempt++) {
      const w = walk(random, len, avoid);
      if (w) return w;
    }
  }
  // Practically unreachable: drop the avoid list and take any fair 3-word chain.
  for (;;) {
    const w = walk(random, 3, new Set());
    if (w) return w;
  }
}
