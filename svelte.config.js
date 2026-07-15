import adapter from '@sveltejs/adapter-node';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
		experimental: {
			// EXPERIMENTAL — required pair with kit.experimental.remoteFunctions below.
			// Remote query resources (e.g. listInventory().current / .refresh()) drive
			// Svelte's async/fork runtime, which is gated behind this flag (Svelte 5.36+).
			// Don't remove one without the other; revisit when both features stabilize.
			async: true
		}
	},
	kit: {
		// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
		// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
		// See https://svelte.dev/docs/kit/adapters for more information about adapters.
		adapter: adapter(),
		experimental: {
			instrumentation: {
				server: true
			},
			// EXPERIMENTAL — enables remote functions (src/lib/remote-functions/*.remote.ts).
			// Paired with compilerOptions.experimental.async above. See ADR 0005.
			remoteFunctions: true
		}
	}
};

export default config;
