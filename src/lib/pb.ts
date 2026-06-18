import PocketBase from 'pocketbase';

// Connecting to the local PocketBase instance (default port: 8090)
const pb = new PocketBase('http://127.0.0.1:8090');

export default pb;
