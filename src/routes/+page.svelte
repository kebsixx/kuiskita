<svelte:head>
	<title>KuisKita</title>
</svelte:head>

<main class="app-shell">
	<section class="mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
		<div>
			<p class="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">KuisKita</p>
			<h1 class="mt-4 max-w-3xl text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl">
				Kuis kelas real-time yang siap dipakai dari satu link.
			</h1>
			<p class="mt-5 max-w-2xl text-base leading-7 text-slate-400">
				Buat group, kumpulkan soal dari peserta, lalu acak pertanyaan untuk dimainkan langsung di kelas.
			</p>

			<div class="mt-8 flex flex-col gap-3 sm:flex-row">
				<a class="primary-action" href="/login">Masuk</a>
				<a class="secondary-action" href="/register">Buat akun</a>
			</div>
		</div>

		<div class="glass-panel rounded-3xl p-6">
			<div class="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
				<div class="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
					<div>
						<p class="text-sm font-semibold text-white">Mode live</p>
						<p class="mt-1 text-xs text-slate-500">Satu soal, satu momen, satu kelas.</p>
					</div>
					<span class="status-badge">Private</span>
				</div>

				<div class="py-8 text-center">
					<p class="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-400">Soal dari NRP: 3125600006</p>
					<p class="mx-auto mt-5 max-w-lg text-3xl font-black leading-tight text-white">
						Apa fungsi utama enkripsi pada jawaban kuis?
					</p>
				</div>

				<div class="rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400">
					Jawaban tetap terkunci sampai pemilik soal memasukkan password.
				</div>
			</div>
		</div>
	</section>
</main>
