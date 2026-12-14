import { isAdmin } from "@/lib/admin/auth";
import { KRAMA_OPEN } from "@/lib/site";

/**
 * Whether to render a প্রত্নক্রম page: while it's closed (`KRAMA_OPEN`), only for someone signed in to the admin page.
 * Each page asks this before anything else and shows `UnderConstruction` if not. It has to be the page, not a layout:
 * a page under a layout that hides it is still rendered and sent with the layout.
 */
export const kramaShown = async (): Promise<boolean> => KRAMA_OPEN || (await isAdmin());
