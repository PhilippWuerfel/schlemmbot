// Shared shape for legal/about prose. A body block is either a plain string, a
// sequence of inline parts (so we can render external links and <code> tokens),
// or a bullet list.
export type Inline = string | { text: string; href: string } | { code: string };

export type Paragraph = string | Inline[] | { list: string[] };

export interface Section {
	heading: string;
	body: Paragraph[];
}
