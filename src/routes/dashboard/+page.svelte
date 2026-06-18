<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import pb from '$lib/pb';

	type Group = {
		id: string;
		group_name: string;
		invite_code: string;
		is_public: boolean;
		creator: string;
		created?: string;
	};

	let groups = $state<Group[]>([]);
	let groupName = $state('');
	let isLoading = $state(true);
	let isSaving = $state(false);
	let isModalOpen = $state(false);
	let errorMessage = $state('');
	let copiedGroupId = $state('');

	function getCreatorId() {
		return pb.authStore.model?.id;
	}

	function createInviteCode() {
		const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
		const values = crypto.getRandomValues(new Uint8Array(6));
		return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
	}

	function getPocketBaseErrorMessage(error: unknown, fallback: string) {
		const pocketBaseError = error as {
			status?: number;
			message?: string;
			response?: { message?: string };
		};
		const status = pocketBaseError.status ? ` (${pocketBaseError.status})` : '';
		const message = pocketBaseError.response?.message || pocketBaseError.message;

		return message ? `${fallback}${status}: ${message}` : fallback;
	}

	async function loadGroups() {
		const creatorId = getCreatorId();

		if (!creatorId) {
			await goto('/login?redirect=/dashboard');
			return;
		}

		isLoading = true;
		errorMessage = '';

		try {
			groups = await pb.collection('groups').getFullList<Group>({
				filter: `creator = "${creatorId}"`,
				sort: '-created'
			});
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal memuat daftar group');
		} finally {
			isLoading = false;
		}
	}

	async function createGroup(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';

		const creatorId = getCreatorId();
		const cleanedGroupName = groupName.trim();

		if (!creatorId) {
			await goto('/login?redirect=/dashboard');
			return;
		}

		if (!cleanedGroupName) {
			errorMessage = 'Nama group wajib diisi.';
			return;
		}

		isSaving = true;

		try {
			const newGroup = await pb.collection('groups').create<Group>({
				group_name: cleanedGroupName,
				invite_code: createInviteCode(),
				is_public: false,
				creator: creatorId
			});

			groups = [newGroup, ...groups];
			groupName = '';
			isModalOpen = false;
		} catch (error) {
			console.error(error);
			errorMessage = getPocketBaseErrorMessage(error, 'Gagal membuat group baru');
		} finally {
			isSaving = false;
		}
	}

	async function copyShareLink(group: Group) {
		const shareLink = `${window.location.origin}/group/${group.invite_code}`;

		try {
			await navigator.clipboard.writeText(shareLink);
			copiedGroupId = group.id;
			setTimeout(() => {
				if (copiedGroupId === group.id) copiedGroupId = '';
			}, 1800);
		} catch (error) {
			console.error(error);
			errorMessage = 'Gagal menyalin link. Coba salin ulang dari browser.';
		}
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/login?redirect=/dashboard');
			return;
		}

		loadGroups();
	});
</script>

<svelte:head>
	<title>Dashboard | KuisKita</title>
</svelte:head>

<main class="app-shell">
	<section class="page-wrap">
		<header class="flex flex-col gap-5 border-b border-slate-800 pb-8 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">Dashboard</p>
				<h1 class="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Group kuis kamu</h1>
				<p class="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
					Kelola group kuis kelas, buat invite code, dan bagikan link ke peserta.
				</p>
			</div>

			<button
				class="primary-action text-sm"
				type="button"
				onclick={() => (isModalOpen = true)}
			>
				Buat Group Baru
			</button>
		</header>

		{#if errorMessage}
			<p class="notice-error mt-6">{errorMessage}</p>
		{/if}

		{#if isLoading}
			<div class="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
				{#each Array(3) as _}
					<div class="glass-panel h-44 animate-pulse rounded-2xl"></div>
				{/each}
			</div>
		{:else if groups.length === 0}
			<div class="glass-panel mt-10 rounded-2xl border-dashed px-6 py-12 text-center">
				<h2 class="text-xl font-semibold text-white">Belum ada group</h2>
				<p class="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
					Buat group pertama untuk mulai membagikan kuis ke kelas.
				</p>
				<button
					class="primary-action mt-6 text-sm"
					type="button"
					onclick={() => (isModalOpen = true)}
				>
					Buat Group Baru
				</button>
			</div>
		{:else}
			<div class="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
				{#each groups as group (group.id)}
					<article class="glass-panel flex min-h-56 flex-col rounded-2xl p-5 transition-all hover:-translate-y-1 hover:border-slate-700">
						<div class="flex items-start justify-between gap-4">
							<div>
								<h2 class="text-lg font-semibold text-white">{group.group_name}</h2>
								<p class="mt-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-400">
									{group.invite_code}
								</p>
							</div>
							<span class="status-badge">
								{group.is_public ? 'Public' : 'Private'}
							</span>
						</div>

						<div class="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-400">
							/group/{group.invite_code}
						</div>

						<button
							class="secondary-action mt-auto w-full text-sm text-cyan-200"
							type="button"
							onclick={() => copyShareLink(group)}
						>
							{copiedGroupId === group.id ? 'Link Tersalin' : 'Copy Share Link'}
						</button>
					</article>
				{/each}
			</div>
		{/if}
	</section>

	{#if isModalOpen}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 py-8 backdrop-blur-sm">
			<div class="glass-panel w-full max-w-md rounded-2xl p-6">
				<div class="flex items-start justify-between gap-4">
					<div>
						<h2 class="text-2xl font-semibold text-white">Buat group baru</h2>
						<p class="mt-2 text-sm leading-6 text-slate-400">
							Invite code akan dibuat otomatis setelah group disimpan.
						</p>
					</div>
					<button
						class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-400 transition hover:bg-slate-800 hover:text-white"
						type="button"
						aria-label="Tutup modal"
						onclick={() => (isModalOpen = false)}
					>
						X
					</button>
				</div>

				<form class="mt-6 space-y-5" onsubmit={createGroup}>
					<label class="block">
						<span class="field-label">Nama group</span>
						<input
							class="field-control"
							type="text"
							placeholder="Kuis Pemrograman Kelas A"
							bind:value={groupName}
						/>
					</label>

					<div class="flex gap-3">
						<button
							class="secondary-action flex-1 text-sm"
							type="button"
							onclick={() => (isModalOpen = false)}
						>
							Batal
						</button>
						<button
							class="primary-action flex-1 text-sm"
							type="submit"
							disabled={isSaving}
						>
							{isSaving ? 'Menyimpan...' : 'Simpan'}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}
</main>
