export const salesWhatsappLink = {
  href: "https://wa.me/529996690192",
  target: "_blank",
  rel: "noopener",
};
export const ulinkBookingUrl = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2ecR4k0SPtHyjcpC61Lbs5Niij8R0FYa_l4D34gfYtJr8FR1X3ZsnXfolW0z2wKxy99bwOzJc3?gv=true";

export const contactWhatsapp = "https://wa.me/5219996187124";

export function whatsappDraft(recipient: string, message: string) {
  const url = new URL(recipient);
  url.searchParams.set("text", message);
  return url.href;
}
