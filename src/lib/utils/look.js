import {
	CakeSlice,
	Coffee,
	Cookie,
	Croissant,
	CupSoda,
	IceCreamCone,
	Leaf,
	Pizza,
	Salad,
	Sandwich,
	Soup,
	Utensils
} from 'lucide-svelte';

const TONES = ['bg-latte', 'bg-mango-milk', 'bg-ube', 'bg-matcha', 'bg-guava', 'bg-ternatea'];

/** Gives each category name its own background color, which stays when others come and go. */
export const categoryTones = (categories) =>
	Object.fromEntries(categories.map((c) => [c.name, TONES[(c.number - 1) % TONES.length]]));

// The first match wins, so "coffee cake" is a cake and "iced coffee" is a cold drink.
const ICONS = [
	[/cake|cheesecake|brownie|dessert|tart|\bpie\b/, CakeSlice],
	[/cookie|biscuit/, Cookie],
	[/croissant|pastry|pastries|bread|bun|muffin|donut|doughnut|ensaymada|pandesal/, Croissant],
	[/ice cream|gelato|sundae|halo/, IceCreamCone],
	[/sandwich|burger|toast|panini|\bclub\b/, Sandwich],
	[/pizza/, Pizza],
	[/salad/, Salad],
	[/soup|ramen|noodle|lugaw|pasta/, Soup],
	[/iced|cold|frapp|shake|smoothie|soda|juice|lemonade|cooler|milk ?tea/, CupSoda],
	[/matcha|\btea\b/, Leaf],
	[/coffee|latte|espresso|americano|cappuccino|mocha|macchiato|brew|flat white|choco|drink/, Coffee]
];

const find = (text) => ICONS.find(([words]) => words.test(text.toLowerCase()))?.[1];

/** An icon guessed from the product name, then from its category. */
export const productIcon = (name, category = '') => find(name) ?? find(category) ?? Utensils;
