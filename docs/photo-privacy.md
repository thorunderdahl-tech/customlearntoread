# Customer photos are private

Every photo a family sends, and every child's photo added in admin, goes into its own private Vercel Blob store. Finished books, art and character sheets stay in the public store as before.

- **Address:** orders, Stripe and emails hold `/api/photo/<owner>/<id>`. It opens only in the browser that sent the photo, or after the admin sign-in. Anyone else gets "Not found".
- **Code:** `lib/photoStore.ts` is the only file that reads or writes photos. `lib/photos.ts` has the link rules and the deletion rule.
- **No public fallback:** if the private store or the signing secret is missing, uploads are refused before the file is read, and orders still work without a photo.
- **Deletion:** unchanged. Two weeks after the book arrives (`/api/cron/tidy`).

## The two stores (Vercel, project `customlearntoread-z3hs`)
- `cltr-customer-photos-private`: the live site only.
- `cltr-photos-test-private`: previews only, so trial uploads never land beside real photos.

Both are connected with the prefix `PHOTOS`, which sets `PHOTOS_STORE_ID`. The site signs in with Vercel's short-lived token, so no long-lived key is stored. If one is ever needed, the code also accepts `PHOTOS_READ_WRITE_TOKEN`. Leave the `BLOB_...` settings alone: they belong to the public store.

## Older photos
While any are still public, `/admin` shows a card: "Move them" copies each one to private storage, checks the copy and updates its orders. "Delete the public copies" is a separate tap. Photos at Cloudinary are copied too, but have to be deleted in Cloudinary, and its unsigned upload preset turned off there.

## Why there are two storage packages
`private-blob` is a newer version of `@vercel/blob` that supports private files. The older one still handles books and art, so this change can't affect them.
