# BetterAllen

The public website of Allen — services, government, and tourism content published for residents and visitors. Content is maintained by **Maintainers** as files in the repository.

## Language

**Maintainer**:
The person who edits site content directly in the repository. Maintainers are the primary editors; routine edits require no application-code changes.
_Avoid_: Admin, editor, staff user

**Section**:
One of the top-level areas of the site: Services, Government, Tourism, or About. A Section does not always have a page of its own.
_Avoid_: Area, branch

**Category**:
A named grouping of related content within one **Section** (Services, Government, or Tourism), identified by a slug unique across the site. Each **Category** owns its metadata and its content in one folder.
_Avoid_: Section (a Section contains Categories), topic

**Service Document**:
A single service page written in Markdown, belonging to exactly one **Category**. Its title comes from its first heading and its description from its first paragraph.
_Avoid_: Document (alone), service page on its own is fine in prose but not as a term

**Online Application**:
A way to apply for a service on Allen's official eLGU site, offered beside the walk-in steps of a **Service Document**. BetterAllen links to it and never receives the application.
_Avoid_: eLGU service, eGov service, e-service

**Place**:
A tourism destination — a beach, resort, café, hotel, or heritage site — belonging to exactly one tourism **Category**. A Place has a structured entry (name, description, barangay, image) and its own page; it may optionally carry a Markdown body for longer text.
_Avoid_: Tourism card, listing, spot

**Government Listing**:
Structured data presented as lists or cards — elected officials, municipal offices, barangays — rather than prose documents. A Government Listing's entries are data records, not **Service Documents**.
_Avoid_: Government page, official document

**Hotline**:
A named public contact number that residents can call for urgent help or essential services. Hotlines are entries of a **Government Listing**.
_Avoid_: Emergency contact, emergency number

**Island**:
A component of a page that requires interactivity in the browser. Everything that is not an Island is rendered to static HTML with no client-side JavaScript cost.
_Avoid_: Widget, client component
