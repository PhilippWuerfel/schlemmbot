import { BookOpen, Package, ChefHat, User, type LucideIcon } from '@lucide/svelte';
import type { MessageKey } from '$lib/i18n/messages';

export type NavItem = {
	labelKey: MessageKey;
	href: string;
	icon: LucideIcon;
};

export const navItems: NavItem[] = [
	{ labelKey: 'nav_recipes', href: '/recipes', icon: BookOpen },
	{ labelKey: 'nav_inventory', href: '/inventory', icon: Package },
	{ labelKey: 'nav_cook', href: '/cook', icon: ChefHat },
	{ labelKey: 'nav_user', href: '/user', icon: User }
];
