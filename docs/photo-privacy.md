# Customer photos are private

Every photo a family sends, and every child's photo added in admin, goes into its own private Vercel Blob store. Finished books, art and character sheets stay in the public store as before.

- **Address:** orders, Stripe and emails hold `/api/photo/<owner>/<id>`. It opens only in the browser that sent the photo, or after the admin sign-in. Anyone else gets "Not found".
- **Code:** `lib/photoStore.ts` is the only file that reads or writes photos. `lib/photos.ts` has the link rules and the deletion rule.
- **No public fallback:** if the private store or the signing secret is missing, uploads are refused before the file is read, and orders still work without a photo.
- **Agreement first:** no photo uploads, and no AI reads one, until a parent signs (`lib/photoConsent.ts` has the words, `lib/consentStore.ts` keeps the copies). Children in Illinois and Washington: no photos. Change the words, change `CONSENT_VERSION`. On the order form the photo button appears once both boxes are checked and the name is typed. Choosing the first photo saves the signature, and nothing uploads if that fails. Photos of pets, toys and places have their own short agreement (`THINGS_AGREEMENT`): no people, and theirs to use. It has its own signed copy and its own cookie, and neither one opens the door for the other. An order can carry both.
- **Someone else in the story:** each extra character has its own agreement (`PERSON_AGREEMENT`), its own signed copy naming them, and its own cookie (`person1`, `person2`). Up to two photos each. The links go in the "Character photos" column, and Special details says whose are whose. `PHOTO_COLUMNS` and `PHOTO_BOXES` in `lib/photos.ts` list every place a photo link can be, and the clean-up reads them all. A new place has to be added there.
- **Where signed copies are:** `photo-consents/<browser>/<id>.json` in the private store, plus `<id>-order-<order>.json` tying it to an order, plus a summary in the order's "Consent record" column. Photo deletion can't touch them.
- **Deletion:** `/api/cron/tidy`, every morning. Two weeks after the book arrives; 30 days if there's no paid order (it asks Stripe first); 180 days if a paid order is never marked Delivered. It looks again to be sure, writes `photo-log/<day>.json`, and emails us the same day if anything fails. The morning email says so if it didn't run.
- **Copies outside the site:** the Mac, ChatGPT, Claude and email. The morning email lists each order until someone taps "I deleted the other copies".
- **Columns the Orders table needs:** "Consent record" and "Character photos" (long text), "No reminders", "Photos deleted on" and "Other copies deleted on".

## The two stores (Vercel, project `customlearntoread-z3hs`)
- `cltr-customer-photos-private`: the live site only.
- `cltr-photos-test-private`: previews only, so trial uploads never land beside real photos.

Both are connected with the prefix `PHOTOS`, which sets `PHOTOS_STORE_ID`. The site signs in with Vercel's short-lived token, so no long-lived key is stored. If one is ever needed, the code also accepts `PHOTOS_READ_WRITE_TOKEN`. Leave the `BLOB_...` settings alone: they belong to the public store.

## Older photos
While any are still public, `/admin` shows a card: "Move them" copies each one to private storage, checks the copy and updates its orders. "Delete the public copies" is a separate tap. Photos at Cloudinary are copied too, but have to be deleted in Cloudinary, and its unsigned upload preset turned off there.

## Why there are two storage packages
`private-blob` is a newer version of `@vercel/blob` that supports private files. The older one still handles books and art, so this change can't affect them.

## Orders people start and don't finish
Tapping Next on the first screen saves the email, first name, age, pronoun and topics as a "Started" row (`app/api/start`). If they order, that row becomes the order. If not, `/api/cron/abandoned` sends one reminder the next morning and deletes the row after 30 days. The rules and words are in `lib/reminders.ts`. The reminder needs `MAILING_ADDRESS` in Vercel, because US law asks for a mailing address in it, and doesn't go out without one. Draft copies of the site save nothing.
