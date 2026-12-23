import type { Directory } from '../../domain/types';
import { contactsWorkbook } from '../../exporters/workbook';
import { ContactList } from '../components/ContactList';

export const ContactsView = ({ directory: { contacts, unresolved } }: { directory: Directory }) => (
  <ContactList baseName="contacts" contacts={contacts} createSheets={(shown) => contactsWorkbook(shown, unresolved)} />
);
