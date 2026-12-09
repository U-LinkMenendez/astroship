export const salesWhatsappLink = {
  href: "https://wa.me/529996690192",
  target: "_blank",
  rel: "noopener",
};
export const contactWhatsapp = "https://wa.me/5219996187124";

export function whatsappDraft(recipient: string, message: string) {
  const url = new URL(recipient);
  url.searchParams.set("text", message);
  return url.href;
}
