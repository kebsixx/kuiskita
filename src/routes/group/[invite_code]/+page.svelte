<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { encryptAnswer } from '$lib/crypto/e2ee';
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
		expand?: {
			creator?: User;
		};
	};

	type Question = {
		id: string;
		group: string;
		user: string;
		question_text: string;
		encrypted_answer: string;
		is_played: boolean;
		created?: string;
		expand?: {
			user?: User;
		};
	};

	type Contributor = {
		id: string;
		nrp: string;
	};

	let group = $state<Group | null>(null);
	let questions = $state<Question[]>([]);
	let contributors = $state<Contributor[]>([]);
	let questionText = $state('');
	let answerText = $state('');
	let passwordInput = $state('');
	let isLoading = $state(true);
	let isSubmitting = $state(false);
	let successMessage = $state('');
	let errorMessage = $state('');

	const inviteCode = $derived($page.params.invite_code);
	const currentUserId = $derived(pb.authStore.model?.id);
	const isCreator = $derived(Boolean(group && currentUserId === group.creator));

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

	function collectContributors(questionList: Question[]) {
		const contributorMap = new Map<string, Contributor>();

		for (const question of questionList) {
			const user = question.expand?.user;
			const id = user?.id || question.user;

			if (!contributorMap.has(id)) {
				contributorMap.set(id, {
					id,
					nrp: nrpFromUser(user)
				});
			}
		}

		contributors = Array.from(contributorMap.values());
	}

	async function loadGroupPage() {
		if (!pb.authStore.isValid) {
			await goto(`/login?redirect=${encodeURIComponent(`/group/${inviteCode}`)}`);
			return;
		}

		isLoading = true;
		errorMessage = '';

		try {
			group = await pb.collection('groups').getFirstListItem<Group>(pb.filter('invite_code = {:inviteCode}', { inviteCode }), {
				expand: 'creator'
			});
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal memuat data group');
			isLoading = false;
			return;
		}

		try {
			questions = await pb.collection('questions').getFullList<Question>({
				filter: pb.filter('group = {:groupId}', { groupId: group.id }),
				expand: 'user',
				sort: '-created'
			});

			collectContributors(questions);
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal memuat daftar soal');
		} finally {
			isLoading = false;
		}
	}

	async function submitQuestion(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';
		successMessage = '';

		if (!group || !currentUserId) {
			await goto(`/login?redirect=${encodeURIComponent(`/group/${inviteCode}`)}`);
			return;
		}

		const cleanedQuestion = questionText.trim();
		const cleanedAnswer = answerText.trim();

		if (!cleanedQuestion || !cleanedAnswer || !passwordInput) {
			errorMessage = 'Teks soal, jawaban, dan password wajib diisi.';
			return;
		}

		isSubmitting = true;

		try {
			const encryptedAnswer = await encryptAnswer(cleanedAnswer, passwordInput);
			const createdQuestion = await pb.collection('questions').create<Question>({
				group: group.id,
				user: currentUserId,
				question_text: cleanedQuestion,
				encrypted_answer: encryptedAnswer,
				is_played: false
			});

			const currentUser = pb.authStore.model as User | null;
			questions = [
				{
					...createdQuestion,
					expand: {
						user: currentUser ?? undefined
					}
				},
				...questions
			];
			collectContributors(questions);
			questionText = '';
			answerText = '';
			passwordInput = '';
			successMessage = 'Soal berhasil disetor dan jawaban sudah dienkripsi.';
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal menyetor soal');
		} finally {
			isSubmitting = false;
		}
	}

	onMount(() => {
		loadGroupPage();
	});
</script>

<svelte:head>
	<title>{group?.group_name || 'Group'} | KuisKita</title>
</svelte:head>

<main class="app-shell">
	<section class="page-wrap">
		{#if isLoading}
			<div class="grid min-h-[70vh] place-items-center">
				<div class="h-20 w-20 animate-pulse rounded-full border-4 border-cyan-400/30 border-t-cyan-400"></div>
			</div>
		{:else if group}
			<header class="glass-panel overflow-hidden rounded-3xl p-6 sm:p-8">
				<div class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">
							Group {group.invite_code}
						</p>
						<h1 class="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
							{group.group_name}
						</h1>
						<p class="mt-4 text-sm leading-6 text-slate-400">
							Pembuat group: <span class="font-semibold text-white">{nrpFromUser(group.expand?.creator)}</span>
						</p>
					</div>

					{#if isCreator}
						<a
							class="primary-action text-sm"
							href={`/group/${group.invite_code}/live`}
						>
							Mulai Kuis Live
						</a>
					{/if}
				</div>
			</header>

			{#if errorMessage}
				<p class="notice-error mt-6">{errorMessage}</p>
			{/if}

			{#if successMessage}
				<p class="notice-success mt-6">{successMessage}</p>
			{/if}

			<div class="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
				<aside class="glass-panel rounded-2xl p-6">
					<div class="flex items-center justify-between gap-4">
						<h2 class="text-xl font-semibold text-white">Kontributor</h2>
						<span class="status-badge">
							{contributors.length} NRP
						</span>
					</div>

					{#if contributors.length === 0}
						<p class="mt-5 text-sm leading-6 text-slate-400">
							Belum ada kontributor. Jadilah penyetor soal pertama di group ini.
						</p>
					{:else}
						<div class="mt-5 space-y-3">
							{#each contributors as contributor (contributor.id)}
								<div class="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
									<div class="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cyan-400/20 bg-cyan-400/10 text-sm font-semibold text-cyan-200">
										{contributor.nrp.slice(0, 2).toUpperCase()}
									</div>
									<div>
										<p class="text-sm font-semibold text-slate-100">{contributor.nrp}</p>
										<p class="text-xs text-slate-500">Penyetor soal</p>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</aside>

				<section class="glass-panel rounded-2xl p-6 lg:col-span-2">
					<h2 class="text-xl font-semibold text-white">Setor soal</h2>
					<p class="mt-2 text-sm leading-6 text-slate-400">
						Jawaban akan dienkripsi di browser sebelum dikirim ke PocketBase.
					</p>

					<form class="mt-6 space-y-5" onsubmit={submitQuestion}>
						<label class="block">
							<span class="field-label">Teks soal</span>
							<textarea
								class="field-control min-h-32 resize-y"
								placeholder="Tuliskan soal yang akan muncul saat live game..."
								bind:value={questionText}
							></textarea>
						</label>

						<label class="block">
							<span class="field-label">Teks jawaban</span>
							<textarea
								class="field-control min-h-24 resize-y"
								placeholder="Jawaban ini akan disimpan sebagai encrypted_answer"
								bind:value={answerText}
							></textarea>
						</label>

						<label class="block">
							<span class="field-label">Password akun untuk enkripsi</span>
							<input
								class="field-control"
								type="password"
								autocomplete="current-password"
								placeholder="Ketik ulang password akunmu"
								bind:value={passwordInput}
							/>
						</label>

						<button
							class="primary-action w-full text-sm"
							type="submit"
							disabled={isSubmitting}
						>
							{isSubmitting ? 'Mengenkripsi...' : 'Setor Soal'}
						</button>
					</form>
				</section>
			</div>
		{:else}
			<div class="notice-error px-6 py-8">
				{errorMessage || 'Group tidak ditemukan.'}
			</div>
		{/if}
	</section>
</main>
