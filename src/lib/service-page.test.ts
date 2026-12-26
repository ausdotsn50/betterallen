import { describe, expect, it } from 'vitest';
import {
  arrangeServicePage,
  labelChecklists,
  numberSteps,
  officeContact,
  relatedDocuments,
} from './service-page';

const row = (label: string, value: string) =>
  `<tr>\n<td><strong>${label}</strong></td>\n<td>${value}</td>\n</tr>`;
const html = `<p>Intro.</p>
<hr>
<h2 id="what-you-need-to-know">What You Need to Know</h2>
<table><tbody>
${row('Office', 'Permits Office')}
${row('Classification', 'Simple Transaction')}
${row('Who May Avail', 'All owners')}
${row('Estimated Processing Time', '2 days')}
${row('Renewal Deadline', 'January 20')}
${row('Fees', 'None')}
</tbody></table>
<hr>
<h2 id="how-to-apply">How to Apply</h2>
<h3 id="step-1-go">Step 1: Go</h3>
<p>Go there.</p>
<h2 id="requirements">Requirements</h2>
<h3 id="documents-needed">Documents Needed</h3>
<ul class="contains-task-list">
<li class="task-list-item"><input type="checkbox" disabled> Clearance — <em>Barangay Hall</em></li>
</ul>
<h3 id="eligibility">Eligibility</h3>
<ul>
<li>Residents</li>
</ul>
<h2 id="fee-schedule">Fee Schedule</h2>
<p>Free.</p>
<h2 id="contact-information">Contact Information</h2>
<ul>
<li><strong>Office</strong>: Window 2, Municipality of Allen</li>
<li><strong>Address</strong>: <a href="https://maps.app.goo.gl/x">Kinabranan II , Allen</a></li>
<li><strong>Contact Number</strong>: 0917-704-0680</li>
<li>Facebook Page: <a href="https://www.facebook.com/x">https://www.facebook.com/x</a></li>
<li><strong>Fax</strong>: 123</li>
</ul>
<blockquote>
<p>Come early.</p>
</blockquote>`;

describe('arrangeServicePage', () => {
  const page = arrangeServicePage(html);

  it('puts who and what to bring above the steps', () => {
    expect(page.sections.map(s => [s.id, s.title])).toEqual([
      ['who-can-apply', 'Who Can Apply'],
      ['requirements', 'What to Bring'],
      ['how-to-apply', 'How to Apply'],
      ['fee-schedule', 'Fee Schedule'],
    ]);
    expect(page.sections[0].html).toContain('All owners');
    expect(page.sections[0].html).toContain('Residents');
    expect(page.sections[1].html).not.toContain('Documents Needed');
  });

  it('puts the fee first, and keeps rows and lines it does not know', () => {
    expect(page.facts).toEqual([
      { label: 'Fee', html: 'None' },
      { label: 'Processing time', html: '2 days' },
      { label: 'Renewal Deadline', html: 'January 20' },
      { label: 'Fax', html: '123' },
    ]);
    expect(page.transaction).toEqual(['Simple Transaction']);
  });

  it('keeps the online option and its reminder out of the facts', () => {
    const online = (value: string) =>
      arrangeServicePage(
        html.replace('</tbody>', `${row('Apply Online', value)}</tbody>`)
      );
    expect(page.online).toBeUndefined();
    expect(online('Yes').online).toEqual({});
    expect(online('Yes. Ends soon.').online).toEqual({
      reminder: 'Ends soon.',
    });
    expect(online('Yes').facts).toEqual(page.facts);
    const named = arrangeServicePage(
      html.replace(
        '</tbody>',
        `${row('Apply Online', 'Yes')}${row('Online Service', 'CEDULA')}</tbody>`
      )
    );
    expect(named.online).toEqual({ service: 'CEDULA' });
    expect(named.facts).toEqual(page.facts);
  });

  it('makes the walk-in steps a group, only beside an online option', () => {
    const steps = (source: string) =>
      arrangeServicePage(source).sections.find(s => s.id === 'how-to-apply')!;
    expect(steps(html).hasOnline).toBeUndefined();
    expect(steps(html).html).not.toContain('walk-in');
    const both = steps(
      html.replace('</tbody>', `${row('Apply Online', 'Yes')}</tbody>`)
    );
    expect(both.hasOnline).toBe(true);
    expect(both.html).toMatch(
      /^<h3 id="walk-in">At the Municipal Hall<\/h3><ol class="service-steps"><li><h4/
    );
  });

  it('reads the contact lines and the remark', () => {
    expect(page).toMatchObject({
      office: 'Permits Office',
      desk: 'Window 2',
      address: {
        html: 'Kinabranan II, Allen',
        mapUrl: 'https://maps.app.goo.gl/x',
      },
      phone: { text: '0917-704-0680', href: 'tel:09177040680' },
      facebook: 'https://www.facebook.com/x',
    });
    expect(page.note).toContain('Come early.');
  });

  it('does not offer to call a number with too many digits', () => {
    const wrong = arrangeServicePage(
      html.replace('0917-704-0680', '0945-4503-4847')
    );
    expect(wrong.phone).toEqual({ text: '0945-4503-4847' });
  });
});

describe('officeContact', () => {
  it('picks the phone, then the email, then Facebook', () => {
    const phone = { text: '0917-704-0680', href: 'tel:09177040680' };
    const email = 'office@example.com';
    const facebook = 'https://www.facebook.com/x';
    expect(officeContact({ phone, email, facebook })?.href).toBe(phone.href);
    // A number that nobody can call is skipped.
    expect(
      officeContact({ phone: { text: '123' }, email, facebook })?.href
    ).toBe('mailto:office@example.com');
    expect(officeContact({ facebook })?.href).toBe(facebook);
    expect(officeContact({})).toBeUndefined();
  });
});

describe('labelChecklists', () => {
  it('labels the checkbox, and leaves a nested list outside', () => {
    expect(
      labelChecklists(
        '<li><input type="checkbox" disabled> Proof:\n<ul>\n<li>Title</li>\n</ul>\n</li>'
      )
    ).toBe(
      '<li><label><input type="checkbox"><span>Proof:</span></label>\n<ul>\n<li>Title</li>\n</ul>\n</li>'
    );
  });

  it('names the source of a document', () => {
    const label = (source: string) =>
      labelChecklists(
        `<li><input type="checkbox" disabled> ID — <em>${source}</em></li>`
      );
    expect(label('Barangay Hall')).toContain(
      '<small>From: Barangay Hall</small>'
    );
    expect(label('any valid ID')).toContain('<small>any valid ID</small>');
  });
});

describe('numberSteps', () => {
  it('starts a new list for each group of steps', () => {
    const steps = numberSteps(
      '<h3 id="a">For A</h3><h3 id="1">Step 1: One</h3><p>x</p><h3 id="b">For B</h3><h3 id="2">Step 1: Two</h3>'
    );
    expect(steps).toBe(
      '<h3 id="a">For A</h3><ol class="service-steps"><li><h4 id="1">One</h4><p>x</p></li></ol><h3 id="b">For B</h3><ol class="service-steps"><li><h4 id="2">Two</h4></li></ol>'
    );
  });

  it('leaves text without steps as it is', () => {
    expect(numberSteps('<p>Walk in.</p>')).toBe('<p>Walk in.</p>');
  });
});

describe('relatedDocuments', () => {
  it('puts documents with the same title words first, without itself', () => {
    const doc = (slug: string, title: string) => ({
      slug,
      title: `${title} — Municipality of Allen`,
    });
    const own = doc('a', 'Secure a Business Permit');
    const all = [own, doc('b', 'File a Complaint'), doc('c', 'Renew a Permit')];
    expect(relatedDocuments(own, all).map(d => d.slug)).toEqual(['c', 'b']);
  });
});
