// Runs MD5 off the page, so checking a big file does not freeze it.
import { md5 } from './md5.js';
self.onmessage = e => self.postMessage(md5(e.data));
