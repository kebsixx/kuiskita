<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { decryptAnswer } from '$lib/crypto/e2ee';
	import pb from '$lib/pb';

	type User = {
		id: string;
		email?: string;
		name?: string;
	};

	type Group = {
		id: string;
		group_name: string;
		invite_code: string;
		creator: string;
	};

	type Question = {
		id: string;
		group: string;
		user: string;
		question_text: string;
		encrypted_answer: string;
		is_played: boolean;
		expand?: {
			user?: User;
		};
	};

	let group = $state<Group | null>(null);
	let currentQuestion = $state<Question | null>(null);
	let passwordInput = $state('');
	let revealedAnswer = $state('');
	let remainingCount = $state(0);
	let isLoading = $state(true);
	let isRandomizing = $state(false);
	let isDecrypting = $state(false);
	let errorMessage = $state('');
	let statusMessage = $state('');

	const inviteCode = $derived($page.params.invite_code);

	function nrpFromUser(user?: User | null) {
		return user?.email?.replace(/@kelas\.com$/i, '') || user?.name || 'Tidak diketahui';
	}

	function getPocketBaseErrorMessage(error: unknown, fallback: string) {
		const pocketBaseError = error as {
			status?: number;
			message?: string;
			response?: { message?: string; data?: Record<string, { message?: string }> };
		};
		const status = pocketBaseError.status ? ` (${pocketBaseError.status})` : '';
		const message = pocketBaseError.response?.message || pocketBaseError.message;
		const details = pocketBaseError.response?.data
			? Object.entries(pocketBaseError.response.data)
					.map(([field, value]) => `${field}: ${value.message || 'tidak valid'}`)
					.join(', ')
			: '';

		if (message && details) return `${fallback}${status}: ${message} (${details})`;
		return message ? `${fallback}${status}: ${message}` : fallback;
	}

	async function fetchUnplayedQuestions() {
		if (!group) return [];

		return pb.collection('questions').getFullList<Question>({
			filter: pb.filter('group = {:groupId} && is_played = false', { groupId: group.id }),
			expand: 'user',
			sort: '-created'
		});
	}

	async function loadLiveGame() {
		if (!pb.authStore.isValid) {
			await goto(`/login?redirect=${encodeURIComponent(`/group/${inviteCode}/live`)}`);
			return;
		}

		isLoading = true;
		errorMessage = '';

		try {
			group = await pb.collection('groups').getFirstListItem<Group>(pb.filter('invite_code = {:inviteCode}', { inviteCode }));

			if (pb.authStore.model?.id !== group.creator) {
				await goto(`/group/${inviteCode}`);
				return;
			}
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal memuat data group live');
			isLoading = false;
			return;
		}

		try {
			const unplayedQuestions = await fetchUnplayedQuestions();
			remainingCount = unplayedQuestions.length;
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal memuat daftar soal live');
		} finally {
			isLoading = false;
		}
	}

	async function pickRandomQuestion() {
		if (!group) return;

		isRandomizing = true;
		errorMessage = '';
		statusMessage = '';
		revealedAnswer = '';
		passwordInput = '';

		try {
			const unplayedQuestions = await fetchUnplayedQuestions();
			remainingCount = unplayedQuestions.length;

			if (unplayedQuestions.length === 0) {
				currentQuestion = null;
				statusMessage = 'Semua soal sudah dimainkan.';
				return;
			}

			const randomIndex = crypto.getRandomValues(new Uint32Array(1))[0] % unplayedQuestions.length;
			currentQuestion = unplayedQuestions[randomIndex];
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal mengacak soal');
		} finally {
			isRandomizing = false;
		}
	}

	async function revealAnswer(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';

		if (!currentQuestion || !passwordInput) {
			errorMessage = 'Password pemilik soal wajib diisi.';
			return;
		}

		isDecrypting = true;

		try {
			revealedAnswer = await decryptAnswer(currentQuestion.encrypted_answer, passwordInput);
			await pb.collection('questions').update(currentQuestion.id, {
				is_played: true
			});

			currentQuestion = {
				...currentQuestion,
				is_played: true
			};
			remainingCount = Math.max(remainingCount - 1, 0);
			statusMessage = 'Jawaban terbuka. Soal ini ditandai sudah dimainkan.';
		} catch (error) {
			console.error(error);
			errorMessage = 'Password salah. Jawaban belum bisa dibuka.';
		} finally {
			isDecrypting = false;
		}
	}

	onMount(() => {
		loadLiveGame();
	});
</script>

<svelte:head>
	<title>Live Game | KuisKita</title>
</svelte:head>

<main class="app-shell overflow-hidden">
	<section class="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
		{#if isLoading}
			<div class="grid flex-1 place-items-center">
				<div class="h-24 w-24 animate-pulse rounded-full border-4 border-cyan-400/30 border-t-cyan-400"></div>
			</div>
		{:else if group}
			<header class="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">Live game</p>
					<h1 class="mt-2 text-2xl font-semibold text-white sm:text-4xl">{group.group_name}</h1>
				</div>

				<div class="flex flex-wrap items-center gap-3">
					<span class="status-badge px-4 py-2 text-sm">
						Sisa soal: <strong class="text-white">{remainingCount}</strong>
					</span>
					<a
						class="secondary-action text-sm"
						href={`/group/${group.invite_code}`}
					>
						Kembali
					</a>
				</div>
			</header>

			{#if errorMessage}
				<p class="notice-error mt-5">{errorMessage}</p>
			{/if}

			{#if statusMessage}
				<p class="notice-success mt-5">{statusMessage}</p>
			{/if}

			<div class="grid flex-1 place-items-center py-8">
				<div class="glass-panel w-full rounded-3xl p-6 sm:p-10">
					{#if currentQuestion}
						<div class="text-center">
							<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">
								Soal dari NRP: {nrpFromUser(currentQuestion.expand?.user)}
							</p>
							<h2 class="mx-auto mt-8 max-w-5xl text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl">
								{currentQuestion.question_text}
							</h2>
						</div>

						{#if revealedAnswer}
							<div class="mx-auto mt-10 max-w-4xl rounded-2xl border border-emerald-300/30 bg-emerald-300/10 p-6 text-center shadow-[0_0_40px_rgba(16,185,129,0.12)]">
								<p class="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-200">Jawaban</p>
								<p class="mt-4 text-3xl font-bold leading-snug text-white sm:text-5xl">{revealedAnswer}</p>
							</div>
						{:else}
							<form class="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-[1fr_auto]" onsubmit={revealAnswer}>
								<input
									class="field-control mt-0 py-4"
									type="password"
									autocomplete="current-password"
									placeholder="Input Password Pemilik Soal untuk Membuka Jawaban"
									bind:value={passwordInput}
								/>
								<button
									class="primary-action px-6 py-4 text-sm"
									type="submit"
									disabled={isDecrypting}
								>
									{isDecrypting ? 'Membuka...' : 'Buka Jawaban'}
								</button>
							</form>
						{/if}
					{:else}
						<div class="py-16 text-center">
							<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">Siap bermain</p>
							<h2 class="mt-5 text-4xl font-black tracking-tight text-white sm:text-6xl">
								Acak soal pertama
							</h2>
							<p class="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-400">
								Tekan tombol untuk memilih satu soal yang belum pernah dimainkan.
							</p>
						</div>
					{/if}

					<div class="mt-10 flex justify-center">
						<button
							class="primary-action rounded-2xl px-8 py-5 text-lg font-black"
							type="button"
							onclick={pickRandomQuestion}
							disabled={isRandomizing}
						>
							{isRandomizing ? 'Mengacak...' : 'Acak Soal'}
						</button>
					</div>
				</div>
			</div>
		{:else}
			<div class="notice-error px-6 py-8">
				{errorMessage || 'Live game tidak ditemukan.'}
			</div>
		{/if}
	</section>
</main>
