import { BookOpen, Package, ChefHat, User, type Icon } from '@lucide/svelte';

export type NavItem = {
	label: string;
	href: string;
	icon: typeof Icon;
};

export const navItems: NavItem[] = [
	{ label: 'Recipes', href: '/recipes', icon: BookOpen },
	{ label: 'Inventory', href: '/inventory', icon: Package },
	{ label: 'Cook', href: '/cook', icon: ChefHat },
	{ label: 'User', href: '/user', icon: User }
];
