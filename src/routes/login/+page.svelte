<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import pb from '$lib/pb';

	let nrp = $state('');
	let password = $state('');
	let errorMessage = $state('');
	let isSubmitting = $state(false);

	function nrpToEmail(value: string) {
		const cleanedValue = value.trim().toLowerCase();
		return cleanedValue.endsWith('@kelas.com') ? cleanedValue : `${cleanedValue}@kelas.com`;
	}

	async function handleLogin(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';

		const cleanedNrp = nrp.trim();

		if (!cleanedNrp || !password) {
			errorMessage = 'NRP dan password wajib diisi.';
			return;
		}

		isSubmitting = true;

		try {
			await pb.collection('users').authWithPassword(nrpToEmail(cleanedNrp), password);
			const redirectTo = $page.url.searchParams.get('redirect') || '/dashboard';
			await goto(redirectTo);
		} catch (error) {
			console.error(error);
			errorMessage = 'Login gagal. Periksa NRP dan password kamu.';
		} finally {
			isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Login | KuisKita</title>
</svelte:head>

<main class="app-shell px-4 py-10">
	<section class="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md items-center justify-center">
		<div class="glass-panel w-full rounded-2xl p-8">
			<div class="mb-8">
				<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">KuisKita</p>
				<h1 class="mt-3 text-3xl font-semibold tracking-tight text-white">Masuk ke kuis</h1>
				<p class="mt-2 text-sm leading-6 text-slate-300">
					Masuk dengan NRP yang sudah terdaftar untuk lanjut ke dashboard.
				</p>
			</div>

			<form class="space-y-5" onsubmit={handleLogin}>
				<label class="block">
					<span class="field-label">NRP</span>
					<input
						class="field-control"
						type="text"
						inputmode="numeric"
						autocomplete="username"
						placeholder="3125600006"
						bind:value={nrp}
					/>
				</label>

				<label class="block">
					<span class="field-label">Password</span>
					<input
						class="field-control"
						type="password"
						autocomplete="current-password"
						placeholder="Masukkan password"
						bind:value={password}
					/>
				</label>

				{#if errorMessage}
					<p class="notice-error">{errorMessage}</p>
				{/if}

				<button
					class="primary-action w-full"
					type="submit"
					disabled={isSubmitting}
				>
					{isSubmitting ? 'Masuk...' : 'Login'}
				</button>
			</form>

			<p class="mt-6 text-center text-sm text-slate-300">
				Belum punya akun?
				<a class="font-semibold text-cyan-400 transition hover:text-cyan-300" href="/register">Register</a>
			</p>
		</div>
	</section>
</main>
