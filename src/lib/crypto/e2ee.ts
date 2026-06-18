// src/lib/crypto/e2ee.ts

// Helper untuk mengubah string biasa menjadi Uint8Array
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Salt konstan sederhana untuk game kuis kelas (idealnya acak, tapi ini cukup aman untuk kuis lokal)
const SALT = textEncoder.encode('kuiskita-salt-kelas-a');

/**
 * Fungsi untuk menghasilkan Encryption Key berbasis Password User (PBKDF2 -> AES-GCM)
 */
async function deriveKey(password: string): Promise<CryptoKey> {
	const baseKey = await crypto.subtle.importKey(
		'raw',
		textEncoder.encode(password),
		'PBKDF2',
		false,
		['deriveKey']
	);

	return crypto.subtle.deriveKey(
		{
			name: 'PBKDF2',
			salt: SALT,
			iterations: 100000,
			hash: 'SHA-256'
		},
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

/**
 * 1. FUNGSI ENKRIPSI JAWABAN (Dijalankan di browser temanmu saat submit soal)
 */
export async function encryptAnswer(answerText: string, passwordUser: string): Promise<string> {
	const key = await deriveKey(passwordUser);

	// Initialization Vector (IV) harus acak setiap kali enkripsi dilakukan
	const iv = crypto.getRandomValues(new Uint8Array(12));

	const encryptedBuffer = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv: iv },
		key,
		textEncoder.encode(answerText)
	);

	// Gabungkan IV dan Data Terenkripsi menjadi satu Array Buffer
	const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
	combined.set(iv, 0);
	combined.set(new Uint8Array(encryptedBuffer), iv.length);

	// Ubah menjadi format Base64 string agar aman disimpan sebagai TEXT di PocketBase
	return btoa(String.fromCharCode(...combined));
}

/**
 * 2. FUNGSI DEKRIPSI JAWABAN (Dijalankan di HP Admin ketika pemilik soal memasukkan password-nya)
 */
export async function decryptAnswer(
	base64Ciphertext: string,
	passwordUser: string
): Promise<string> {
	try {
		const key = await deriveKey(passwordUser);

		// Ubah kembali string Base64 dari database menjadi Uint8Array
		const combined = new Uint8Array(
			atob(base64Ciphertext)
				.split('')
				.map((c) => c.charCodeAt(0))
		);

		// Ambil 12 byte pertama sebagai IV, sisanya adalah ciphertext jawaban
		const iv = combined.slice(0, 12);
		const ciphertext = combined.slice(12);

		const decryptedBuffer = await crypto.subtle.decrypt(
			{ name: 'AES-GCM', iv: iv },
			key,
			ciphertext
		);

		return textDecoder.decode(decryptedBuffer);
	} catch (error) {
		throw new Error('Password salah! Jawaban gagal didekripsi.');
	}
}
