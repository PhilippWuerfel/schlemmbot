// Email HTML bodies interpolate user-controlled values (signup name, requested
// new address). Escape them so a crafted value can't inject markup into mail
// sent from our domain.
export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}
