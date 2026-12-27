import 'server-only';
import type { Mission } from '@/lib/schemas/mission';

export const MISSIONS: readonly Mission[] = [
  {
    id: 'api-master',
    title: 'API Master',
    description: 'Teach ZORB how one program asks another for data or actions.',
    subject: 'Computer Science',
    topic: 'Application Programming Interfaces',
    difficulty: 'beginner',
    introLine: 'Greetings, human! I believe an API is a type of fruit. Prove me wrong!',
    referenceFacts: [
      'An API is a defined set of rules that lets one piece of software request data or actions from another.',
      'An API states which requests are allowed, what inputs they need and what responses come back.',
      'The caller does not need to know how the other system works internally.',
      'In a common web API, a client sends an HTTP request to an endpoint and receives a response, often JSON.',
      'Not every API is a web API: software libraries and operating systems expose APIs too.',
      'An API is not a database, although the service behind an API may read from one.',
    ],
    coreConcepts: [
      { id: 'api-contract', label: 'An agreed set of rules', explanation: 'An API is a contract that defines how software communicates.', required: true, keywords: ['rule', 'contract', 'interface', 'communicat', 'agree'] },
      { id: 'request-response', label: 'Request and response', explanation: 'A client sends a request and the service returns a response.', required: true, keywords: ['request', 'response', 'ask', 'send', 'return'] },
      { id: 'abstraction', label: 'Internals stay hidden', explanation: 'The caller uses the service without knowing how it works inside.', required: false, keywords: ['without knowing', 'hidden', 'inside', 'internal'] },
    ],
    misconceptions: [
      { id: 'api-is-database', claim: 'An API is basically a database that stores information.', correctUnderstanding: 'An API is the interface for requesting data or actions. Storage may happen in a database behind it.', severity: 'critical' },
      { id: 'api-only-internet', claim: 'APIs only work over the internet.', correctUnderstanding: 'Libraries and operating systems also offer APIs that are used on one machine.', severity: 'major' },
      { id: 'api-needs-internals', claim: 'To use an API you must know how the other program is built.', correctUnderstanding: 'You only need the documented requests and responses.', severity: 'minor' },
    ],
    scoringGuidance: [
      'Waiter, menu and power-socket analogies are valid if the student links them to requests or rules.',
      'Do not require the words REST, HTTP or JSON.',
      'Calling an API "only a connection" with no idea of rules or requests is partial understanding.',
    ],
    modelExplanation:
      "An API is an agreed set of rules that lets one program ask another for data or actions. A weather app, for example, sends a request for today's forecast to a weather service. The service finds the data and sends back a response. The app only needs to know what to ask and what comes back, not how the service works inside. An API is not a database, although a database may sit behind it.",
    rounds: [
      { id: 'api-r1', roundNumber: 1, title: 'The explanation', objective: 'Explain what an API is in simple words.', challengePrompt: "Human! What is an API? Explain it like I'm a baby alien, with one everyday comparison.", targetConceptIds: ['api-contract'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
      { id: 'api-r2', roundNumber: 2, title: 'The misconception', objective: 'Correct the idea that an API is a database, and say why.', challengePrompt: 'So an API is basically just a database that stores information, right?', targetConceptIds: ['api-contract'], targetMisconceptionId: 'api-is-database', expectsExample: false, timeLimitSeconds: 60 },
      { id: 'api-r3', roundNumber: 3, title: 'The real world', objective: 'Apply request and response to a real app.', challengePrompt: "A weather app wants to show today's forecast, but another company has the weather data. Walk me through how an API helps the app get it.", targetConceptIds: ['request-response'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
    ],
  },
  {
    id: 'dns-detective',
    title: 'DNS Detective',
    description: 'Teach ZORB how a website name turns into an address.',
    subject: 'Networking',
    topic: 'Domain Name System',
    difficulty: 'beginner',
    introLine: 'Human! I think DNS is a secret society of ducks. Convince me otherwise!',
    referenceFacts: [
      'DNS translates human-readable domain names into IP addresses and other records.',
      'A device usually asks a recursive resolver, often run by an internet provider or a public DNS service.',
      'Without a cached answer, the resolver asks a root server, then a top-level domain server such as .com, then the authoritative name server of the domain.',
      'Answers are cached for a period set by the record time to live (TTL).',
      'DNS does not deliver web pages; the browser connects to the web server separately after it has the address.',
      'Because of caching, a changed record may not be seen by everyone immediately.',
    ],
    coreConcepts: [
      { id: 'name-to-address', label: 'Names become addresses', explanation: 'DNS translates a domain name into an IP address.', required: true, keywords: ['ip', 'address', 'translat', 'phone book', 'phonebook'] },
      { id: 'lookup-chain', label: 'The lookup chain', explanation: 'A resolver follows a hierarchy until the authoritative server answers.', required: true, keywords: ['resolver', 'root', 'authoritative', '.com', 'top-level', 'tld'] },
      { id: 'caching-ttl', label: 'Caching', explanation: 'Answers are remembered for a limited time.', required: false, keywords: ['cache', 'ttl', 'remember'] },
    ],
    misconceptions: [
      { id: 'dns-hosts-website', claim: 'DNS is the computer that stores websites and sends you the pages.', correctUnderstanding: 'DNS only tells your device where to go. A web server sends the pages.', severity: 'critical' },
      { id: 'dns-single-server', claim: 'There is one giant DNS computer that knows every website.', correctUnderstanding: 'DNS is distributed across many servers arranged in a hierarchy.', severity: 'major' },
      { id: 'dns-instant-update', claim: 'A changed DNS record is seen by everyone instantly.', correctUnderstanding: 'Cached answers can remain until their TTL expires.', severity: 'minor' },
    ],
    scoringGuidance: [
      'A phone-book or contacts-list analogy is valid for name-to-address.',
      'For round 3 the student needs the idea of asking further servers in order; naming every server is not required for a passing answer.',
      'Claiming DNS sends the web page is a factual error.',
    ],
    modelExplanation:
      'DNS is the address lookup of the internet. When you type a name, your device asks a resolver for its IP address. If the resolver has not saved the answer, it asks a root server, then the server for the ending such as .com, then the server in charge of that domain, which gives the address. The resolver remembers it for a while. Your browser then contacts the web server, which sends the page.',
    rounds: [
      { id: 'dns-r1', roundNumber: 1, title: 'The explanation', objective: 'Explain why DNS exists.', challengePrompt: "Human! When I type a website name, how does your computer know where to go? Explain DNS like I'm a baby alien, with one comparison.", targetConceptIds: ['name-to-address'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
      { id: 'dns-r2', roundNumber: 2, title: 'The misconception', objective: 'Separate looking up an address from hosting a site.', challengePrompt: 'Got it! DNS is the computer that stores every website and sends me the pages, yes?', targetConceptIds: ['name-to-address'], targetMisconceptionId: 'dns-hosts-website', expectsExample: false, timeLimitSeconds: 60 },
      { id: 'dns-r3', roundNumber: 3, title: 'The real world', objective: 'Walk through an uncached lookup.', challengePrompt: 'Nobody has the answer saved yet. Your friend types a website name. Walk me through how the address gets found.', targetConceptIds: ['lookup-chain'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
    ],
  },
  {
    id: 'photosynthesis-challenge',
    title: 'Photosynthesis Challenge',
    description: 'Teach ZORB how plants make their own food.',
    subject: 'Biology',
    topic: 'Photosynthesis',
    difficulty: 'beginner',
    introLine: 'Greetings! I believe trees survive by secretly eating sandwiches at night. Prove me wrong!',
    referenceFacts: [
      'Plants use light energy to make sugar (glucose) from carbon dioxide and water, releasing oxygen.',
      'Algae and cyanobacteria also carry out oxygen-releasing photosynthesis.',
      'In plants it takes place in chloroplasts, mainly in leaves; chlorophyll absorbs light.',
      'The overall equation is 6CO2 + 6H2O with light energy giving C6H12O6 + 6O2.',
      'The released oxygen comes from splitting water.',
      'Light-dependent reactions make ATP and NADPH, which the Calvin cycle uses to build sugar from CO2.',
      'Most of the dry mass of a plant comes from carbon taken from CO2 in the air, not from soil.',
      'Plants also respire, using oxygen and sugar to release energy, both day and night.',
    ],
    coreConcepts: [
      { id: 'inputs-outputs', label: 'What goes in and out', explanation: 'Carbon dioxide and water become sugar and oxygen.', required: true, keywords: ['carbon dioxide', 'co2', 'water', 'oxygen', 'glucose', 'sugar'] },
      { id: 'light-energy', label: 'Light powers it', explanation: 'Light energy captured by chlorophyll is stored as chemical energy in sugar.', required: true, keywords: ['light', 'sun', 'chlorophyll', 'energy'] },
      { id: 'plant-mass', label: 'Built from air', explanation: 'Plant material is built mainly from carbon dioxide.', required: false, keywords: ['mass', 'air', 'carbon'] },
    ],
    misconceptions: [
      { id: 'food-from-soil', claim: 'Plants eat soil, and soil is their food.', correctUnderstanding: 'Plants make their own sugar from carbon dioxide and water using light. Soil supplies water and minerals.', severity: 'critical' },
      { id: 'no-plant-respiration', claim: 'Plants only take in carbon dioxide and never use oxygen.', correctUnderstanding: 'Plants also respire and use oxygen.', severity: 'major' },
      { id: 'oxygen-from-co2', claim: 'The oxygen plants release comes from carbon dioxide.', correctUnderstanding: 'The released oxygen comes from water.', severity: 'minor' },
    ],
    scoringGuidance: [
      'A kitchen or solar-powered factory analogy is valid if inputs and outputs are correct.',
      'Do not require the equation, ATP or the Calvin cycle.',
      'Saying sunlight is food is inaccurate: light supplies energy, sugar is the food.',
    ],
    modelExplanation:
      "Plants make their own food. Their leaves take in carbon dioxide from the air, and their roots take in water. Inside chloroplasts, chlorophyll captures light, and that energy is used to turn the carbon dioxide and water into sugar. Oxygen is released. The sugar gives the plant energy and building material. Soil provides water and minerals, but it is not the plant's food.",
    rounds: [
      { id: 'photo-r1', roundNumber: 1, title: 'The explanation', objective: 'Explain how plants get food.', challengePrompt: "Human! Your green creatures just sit there. How do they eat? Explain photosynthesis like I'm a baby alien, with one comparison.", targetConceptIds: ['inputs-outputs'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
      { id: 'photo-r2', roundNumber: 2, title: 'The misconception', objective: 'Correct the idea that soil is plant food.', challengePrompt: "Aha! Plants eat soil with their roots, and that's their food, right?", targetConceptIds: ['inputs-outputs'], targetMisconceptionId: 'food-from-soil', expectsExample: false, timeLimitSeconds: 60 },
      { id: 'photo-r3', roundNumber: 3, title: 'The real world', objective: 'Apply the role of light to a failing garden.', challengePrompt: 'My spaceship garden is dying in a dark storage room. It has soil, water and air. Why, and what would you change?', targetConceptIds: ['light-energy'], targetMisconceptionId: null, expectsExample: true, timeLimitSeconds: 60 },
    ],
  },
];

export const getMission = (id: string) => MISSIONS.find((m) => m.id === id);

/** The only mission shape that may reach the browser: no answers, facts or rubric. */
export function toPublicMission(m: Mission) {
  return {
    id: m.id, title: m.title, description: m.description, subject: m.subject, topic: m.topic,
    difficulty: m.difficulty, introLine: m.introLine,
    rounds: m.rounds.map(({ id, roundNumber, title, challengePrompt, timeLimitSeconds }) =>
      ({ id, roundNumber, title, challengePrompt, timeLimitSeconds })),
  };
}
export type PublicMission = ReturnType<typeof toPublicMission>;
