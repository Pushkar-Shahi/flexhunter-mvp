import { screenField } from '../src/page/screen';

describe('fields the helper never fills', () => {
  it.each([
    [{ type: 'password', label: 'Choose one' }, 'password'],
    [{ label: 'Enter the OTP' }, 'password'],
    [{ label: 'Your PIN' }, 'password'],
    [{ label: 'IFSC code' }, 'payment'],
    [{ label: 'UPI ID' }, 'payment'],
    [{ name: 'cardNumber', label: 'Number' }, 'payment'],
    [{ label: 'SSN' }, 'id'],
    [{ name: 'aadhaar_no', label: 'Number' }, 'id'],
    [{ label: 'PAN card number' }, 'id'],
    [{ label: 'Pronouns' }, 'personal'],
    [{ label: 'Are you a veteran?' }, 'personal'],
    [{ label: 'Choose one', options: ['Male', 'Female', 'Prefer not to say'] }, 'personal'],
    [{ label: 'Do you have any health conditions?' }, 'personal'],
    [{ label: 'Caste category' }, 'personal'],
    [{ label: 'I am not a robot', type: 'checkbox' }, 'captcha'],
    [{ label: 'Subscribe to our newsletter', type: 'checkbox' }, 'consent'],
    [{ label: 'I certify the above is true', type: 'checkbox' }, 'consent']
  ])('%o is %s', (field, reason) => expect(screenField(field)).toBe(reason));

  it.each([
    { label: 'Company name' },
    { label: 'PIN code' },
    { label: 'Open to pan India travel?' },
    { label: 'Experience with Swift?' },
    { label: 'Why do you want to join our healthcare team?' },
    { label: 'Marketing tools you know', type: 'checkbox', options: ['Canva', 'Mailchimp'] },
    { label: 'Which privacy law have you studied?' }
  ])('%o is an ordinary field', (field) => expect(screenField(field)).toBeNull());
});
