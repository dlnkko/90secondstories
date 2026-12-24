// What the customer pays, shared by the funnel, the story page and the checkout.
export const FILM_USD = 39;
export const INCLUDED_PEOPLE = 6;
export const EXTRA_PERSON_USD = 5;
// A 90 second film has no room for more people who all speak.
export const MAX_PEOPLE = 10;
// The free preview draws the first ones. The rest are drawn after the payment.
export const PREVIEW_PEOPLE = 3;

// What someone saves if they opened the payment page and left. A standard film goes from $39 to $29.
export const OFFER_OFF_USD = 10;

export const offerPrice = (regular: number) => regular - OFFER_OFF_USD;

// Rounded down, so we never announce more than they save.
export const percentOff = (price: number, regular: number) => Math.floor((1 - price / regular) * 100);

export function filmPrice(people = 0) {
  return FILM_USD + Math.max(0, Math.min(people, MAX_PEOPLE) - INCLUDED_PEOPLE) * EXTRA_PERSON_USD;
}
