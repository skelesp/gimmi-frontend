import { ApiProblem, ProblemCode, ProblemFieldError } from './api-problem';

// Every code of the contract needs a message: a new code in ProblemCode.yaml is a compile error until
// it is added here (sc-3282). The server's `title` and `detail` are never shown.
export const errorMessages: Record<ProblemCode, string> = {
  validation: 'Sommige gegevens zijn niet geldig. Controleer je invoer en probeer opnieuw.',
  unauthenticated: 'Je moet ingelogd zijn om dit te doen.',
  forbidden: 'Je mag dit niet doen.',
  'not-found': 'We vonden niet wat je zocht.',
  'method-not-allowed': 'Deze actie is niet toegestaan.',
  conflict: 'Dit kan nu niet, omdat er intussen iets veranderd is. Probeer opnieuw.',
  'precondition-failed': 'Dit item is intussen gewijzigd. Laad de pagina opnieuw en probeer nog eens.',
  'payload-too-large': 'Het bestand of de gegevens zijn te groot.',
  'unsupported-media-type': 'Dit bestandstype wordt niet ondersteund.',
  unprocessable: 'Dit kan niet met de gegevens die je opgaf.',
  'rate-limited': 'Je doet dit te vaak. Wacht even en probeer opnieuw.',
  internal: 'Er ging iets mis aan onze kant. Probeer het later opnieuw.',
  'not-implemented': 'Deze functie is nog niet beschikbaar.',
  unavailable: 'De dienst is tijdelijk niet beschikbaar. Probeer het straks opnieuw.',
  'wish-fulfilled': 'Deze wens is vervuld en kan niet meer gewijzigd worden.',
  'wish-already-reserved': 'Iemand anders heeft deze wens al gereserveerd.',
  'wish-received': 'De wens is al overhandigd, dus de reservatie kan niet meer gewijzigd worden.',
  'date-in-future': 'Deze datum mag niet in de toekomst liggen.',
  'invalid-credentials': 'Onbekend e-mailadres of fout wachtwoord.',
  'reauthentication-required': 'Log opnieuw in om dit te bevestigen.',
  'email-taken': 'Er bestaat al een account met dit e-mailadres.',
  'password-too-weak': 'Het wachtwoord moet minstens 8 tekens lang zijn.',
  'password-too-long': 'Het wachtwoord is te lang.',
  'current-password-incorrect': 'Het huidige wachtwoord klopt niet.',
  'image-not-found': 'We vonden de afbeelding niet.',
  'image-url-invalid': 'Dit is geen geldig webadres voor een afbeelding.',
  'image-unreachable': 'De website met de afbeelding antwoordt niet.',
  'image-source-refused': 'De website weigert de afbeelding te delen.',
  'image-gone': 'De afbeelding bestaat niet meer op de website.',
  'image-too-large': 'De afbeelding is te groot.',
  'not-an-image': 'Dit is geen afbeelding van een ondersteund type.',
  'image-storage-unavailable': 'Afbeeldingen opslaan lukt nu niet. Probeer het straks opnieuw.',
  'image-search-unavailable': 'Afbeeldingen zoeken lukt nu niet. Probeer het straks opnieuw.',
  'gift-search-phase': 'Dit kan niet meer in deze fase van de zoektocht.',
  'wish-not-available': 'Deze wens is niet meer beschikbaar.',
  'already-on-shortlist': 'Deze wens staat al op de shortlist.',
  'gift-idea-locked': 'Dit onderdeel is al gekocht. Annuleer eerst de aankoop.',
  'voting-not-open': 'Stemmen kan pas als er minstens twee deelnemers meedoen.',
  'nothing-selected': 'Vink eerst aan wat het cadeau wordt.',
  'already-participant': 'Deze persoon zoekt al mee.',
  'gift-search-mismatch': 'Deze zoektocht is voor iemand anders of al afgerond.',
  'recipient-is-self': 'Je kan geen zoektocht voor jezelf starten.',
  'wish-of-other-person': 'Deze wens staat niet op de lijst van de ontvanger.',
  'gift-idea-is-wish': 'Een wens pas je aan op de wenslijst, niet in de zoektocht.',
  'gift-search-not-found': 'We vonden deze zoektocht niet.',
  'not-wish-owner': 'Alleen wie de wens op zijn lijst heeft of ze toevoegde, kan ze aanpassen of verwijderen.',
  'wish-on-own-list': 'Deze wens staat al op je eigen lijst.',
  'not-giver': 'Alleen wie de wens reserveerde, kan de reservatie annuleren.',
  'not-receiver': 'Alleen wie de wens op zijn lijst heeft, kan bevestigen dat het cadeau ontvangen is.',
  'not-own-profile': 'Je kan alleen je eigen profiel aanpassen.',
  'not-own-list': 'Je kan alleen wensen op je eigen lijst zetten. Een idee voor iemand anders zet je in een zoektocht.',
  'not-gift-search-owner': 'Alleen wie de zoektocht startte, kan ze verwijderen.',
  'owner-not-removable': 'Wie de zoektocht startte, kan je niet verwijderen. Die kan de zoektocht wel zelf verlaten.',
  'shortlist-full': 'De shortlist is vol. Haal eerst een idee weg.',
  'too-many-participants': 'Deze zoektocht heeft al het maximale aantal deelnemers.',
  'last-participant': 'Je bent de laatste deelnemer. Verwijder de zoektocht in plaats van ze te verlaten.',
  'gift-idea-not-selected': 'Dit idee hoort niet bij het gekozen cadeau, dus je kan het niet kopen.'
};

// For a code this client does not know yet (clients must treat it as a generic error for the status).
const statusMessages: Record<number, string> = {
  400: errorMessages.validation,
  401: errorMessages.unauthenticated,
  403: errorMessages.forbidden,
  404: errorMessages['not-found'],
  409: errorMessages.conflict,
  412: errorMessages['precondition-failed'],
  413: errorMessages['payload-too-large'],
  415: errorMessages['unsupported-media-type'],
  422: errorMessages.unprocessable,
  429: errorMessages['rate-limited'],
  501: errorMessages['not-implemented'],
  503: errorMessages.unavailable
};

/** The message for the user. Unknown code: the generic message for the status. */
export function problemMessage(problem: ApiProblem): string {
  return errorMessages[problem.code]
    ?? statusMessages[problem.status]
    ?? (problem.status >= 500 ? errorMessages.internal : 'Er ging iets mis. Probeer het opnieuw.');
}

// Rules of `ProblemFieldError.code` (JSON Schema keywords).
const fieldMessages: Record<string, string> = {
  required: 'Dit veld is verplicht.',
  pattern: 'Dit veld heeft een ongeldige vorm.',
  format: 'Dit veld heeft een ongeldige vorm.',
  type: 'Dit veld heeft een ongeldige waarde.',
  enum: 'Kies een van de toegelaten waarden.',
  minLength: 'Deze waarde is te kort.',
  maxLength: 'Deze waarde is te lang.',
  minimum: 'Deze waarde is te klein.',
  maximum: 'Deze waarde is te groot.',
  additionalProperties: 'Dit veld is niet toegelaten.'
};

export function fieldMessage(error: ProblemFieldError): string {
  return fieldMessages[error.code] ?? 'Deze waarde is niet geldig.';
}
