import type { Contact } from '../domain/types';

export const toJson = (contacts: readonly Contact[]): string => JSON.stringify(contacts, null, 2);
