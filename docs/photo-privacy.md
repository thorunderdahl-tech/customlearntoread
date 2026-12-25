# Customer photos are private

Every photo a family sends, and every child's photo added in admin, goes into its own private Vercel Blob store. Finished books, art and character sheets stay in the public store as before.

- **Address:** orders, Stripe and emails hold `/api/photo/<owner>/<id>`. It opens only in the browser that sent the photo, or after the admin sign-in. Anyone else gets "Not found".
- **Code:** `lib/photoStore.ts` is the only file that reads or writes photos. `lib/photos.ts` has the link rules and the deletion rule.
- **No public fallback:** if the private store or the signing secret is missing, uploads are refused before the file is read, and orders still work without a photo.
- **Deletion:** unchanged. Two weeks after the book arrives (`/api/cron/tidy`).

## Connecting the store (once)
Vercel > project `customlearntoread-z3hs` > Storage > Create > Blob, access **Private**. Connect it to the project with the prefix `PHOTOS`. Don't replace the existing `BLOB_...` settings.

The code accepts `PHOTOS_READ_WRITE_TOKEN`, `PHOTOS_BLOB_READ_WRITE_TOKEN`, `PHOTOS_STORE_ID` or `PHOTOS_BLOB_STORE_ID`.

Connect Preview to a separate test store, so trial uploads never land beside real ones.

## Older photos
While any are still public, `/admin` shows a card: "Move them" copies each one to private storage, checks the copy and updates its orders. "Delete the public copies" is a separate tap. Photos at Cloudinary are copied too, but have to be deleted in Cloudinary, and its unsigned upload preset turned off there.

## Why there are two storage packages
`private-blob` is a newer version of `@vercel/blob` that supports private files. The older one still handles books and art, so this change can't affect them.
