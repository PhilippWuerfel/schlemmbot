// Shared shape for legal/about prose. A paragraph is either a plain string or a
// sequence of inline parts so we can render external links and <code> tokens.
export type Inline = string | { text: string; href: string } | { code: string };

export type Paragraph = string | Inline[];

export interface Section {
	heading: string;
	body: Paragraph[];
}
