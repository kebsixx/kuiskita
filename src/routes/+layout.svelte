<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import pb from '$lib/pb';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();

	onMount(() => {
		const unsubscribe = page.subscribe(($page) => {
			const isAuthValid = pb.authStore.isValid;
			const path = $page.url.pathname;

			if ((path.startsWith('/dashboard') || path.startsWith('/group')) && !isAuthValid) {
				goto(`/login?redirect=${encodeURIComponent(path)}`);
			}
		});

		return unsubscribe;
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
{@render children()}
