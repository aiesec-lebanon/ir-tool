import { z } from 'zod';

// Zod would try `new Function` once, and our security policy reports every try.
z.config({ jitless: true });
