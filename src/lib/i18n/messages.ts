import type { Locale } from './locales';

/**
 * The message catalog: every piece of UI/server copy, keyed by a stable id, with
 * one translation per locale. The `satisfies Record<Locale, Record<MessageKey, …>>`
 * constraint is the safety net — if `de` is missing a key that `en` has (or vice
 * versa), `bun run check` fails. Keys are grouped by area with a `section_name`
 * convention; values may contain `{param}` placeholders (see translate.ts).
 *
 * New strings are added here in pairs (en + de).
 */
const en = {
	// Navigation
	nav_recipes: 'Recipes',
	nav_inventory: 'Inventory',
	nav_cook: 'Cook',
	nav_user: 'User',

	// Shared / reusable
	common_cancel: 'Cancel',
	common_save_changes: 'Save changes',
	common_saving: 'Saving…',
	common_loading: 'Loading…',
	common_minutes: '{count} min',
	common_could_not_save: 'Could not save. Please try again.',
	common_invalid_input: 'Invalid input',

	// Recipes list
	recipes_title: 'Recipes',
	recipes_search_placeholder: 'Search recipes…',
	recipes_search_label: 'Search recipes',
	recipes_none_match: 'No recipes match “{query}”.',

	// Recipe card / detail
	recipe_servings_count: '{count} servings',
	recipe_back_to_recipes: 'Recipes',
	recipe_edit: 'Edit',
	recipe_delete: 'Delete',
	recipe_deleting: 'Deleting…',
	recipe_delete_title: 'Delete this recipe?',
	recipe_delete_desc: 'This permanently deletes “{title}” and its ingredients. This cannot be undone.',
	recipe_delete_error: 'Could not delete this recipe. Please try again.',
	recipe_ingredients: 'Ingredients',
	recipe_no_ingredients: 'No ingredients listed.',
	recipe_steps: 'Steps',
	recipe_no_steps: 'No steps listed.',
	recipe_ask: 'Ask about this recipe',
	recipe_share: 'Share',
	recipe_sharing: 'Sharing…',
	recipe_share_shared: 'Share link opened.',
	recipe_share_ready: 'Share link is ready to copy.',
	recipe_share_copied: 'Share link copied.',
	recipe_share_copy: 'Copy',
	recipe_share_error: 'Could not share this recipe. Please try again.',
	recipe_share_active: 'Anyone with this link can view this recipe.',
	recipe_share_revoke: 'Revoke',
	recipe_share_revoking: 'Revoking…',
	recipe_share_revoked: 'Share link revoked.',
	recipe_share_revoke_title: 'Revoke this share link?',
	recipe_share_revoke_desc: 'Anyone using the current link will no longer be able to view this recipe.',
	recipe_share_use_title: 'Use this recipe yourself',
	recipe_share_anonymous_desc: 'Create a free account to add this recipe to your recipes and use personal features.',
	recipe_share_visitor_desc: 'Create a private copy in your recipes. Changes to the original will not affect your copy.',
	recipe_share_owner_desc: 'This is your recipe. Open it to use all personal features.',
	recipe_share_register: 'Create free account',
	recipe_share_import: 'Add to my recipes',
	recipe_share_importing: 'Adding…',
	recipe_share_import_error: 'Could not add this recipe. Please try again.',
	recipe_share_open: 'Open in my recipes',

	// Cook
	cook_title: 'Cook',
	cook_mood: 'What are you in the mood for?',
	cook_intent_use_inventory: 'Use my inventory',
	cook_intent_budget: 'Budget-friendly',
	cook_intent_explore: 'Explore something new',
	cook_prompt_placeholder: 'e.g. something with lentils, no oven (optional)',
	cook_prompt_label: 'Optional request',
	cook_generating: 'Generating…',
	cook_generate: 'Generate',
	cook_inventory_hint_pre: 'Add items to your',
	cook_inventory_hint_post: 'for more tailored results.',
	cook_prefs_hint_pre: 'Set your',
	cook_prefs_hint_link: 'preferences',
	cook_prefs_hint_post: 'for better-suited recipes.',
	cook_generating_recipes: 'Generating your recipes…',
	cook_generating_count: 'Generating {count} recipes… this can take a few seconds.',
	cook_your_recipes: 'Your recipes',
	cook_demo_badge: 'Demo recipes (no AI key)',
	cook_saved_hint: 'These are saved to your Recipes tab.',
	cook_error: 'Recipe generation is temporarily unavailable. Please try again.',
	cook_error_failed: 'Recipe generation failed. Please try again.',

	// Inventory
	inventory_title: 'Inventory',
	inventory_add_item: 'Add an item',
	inventory_add_item_button: 'Add item',
	inventory_your_pantry: 'Your pantry',
	inventory_empty: 'Nothing yet. Add your first item above.',
	inventory_edit_item: 'Edit item',
	inventory_edit_aria: 'Edit {name}',
	inventory_delete_aria: 'Delete {name}',

	// Inventory form
	form_name: 'Name',
	form_name_placeholder: 'e.g. tomatoes',
	form_quantity: 'Quantity',
	form_unit: 'Unit',
	form_quantity_nan: 'Quantity must be a number.',

	// Inventory smart input (ADR 0008)
	inventory_smart_label: 'Quick add',
	inventory_smart_placeholder: 'e.g. 500 ml olive oil',
	inventory_smart_hint: 'Type amount, unit and name together — we split it.',
	inventory_smart_searching: 'Searching…',
	inventory_smart_no_matches: 'No matching ingredients',

	// Fridge-photo scan (ADR 0011)
	inventory_scan_button: 'Scan fridge',
	inventory_scan_scanning: 'Scanning…',
	inventory_scan_review_title: 'Review detected items',
	inventory_scan_hint: 'Names are pre-filled from your photo. Set quantities, fix names, then add.',
	inventory_scan_add_all: 'Add all',
	inventory_scan_adding: 'Adding…',
	inventory_scan_count_unit: 'pieces',
	inventory_scan_remove_aria: 'Remove {name}',
	inventory_scan_confidence_low: 'Low confidence',
	inventory_scan_low_hint: 'Some items were hard to read — check them, or add anything missing by hand.',
	inventory_scan_empty: 'No items detected. Add them by hand above.',
	inventory_scan_error: 'Could not scan the photo. Please try again.',
	inventory_scan_demo_badge: 'Demo scan (no AI key)',

	// Attribution (CC BY 4.0)
	credits_ingredient_data:
		'Ingredient data: Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut, CC BY 4.0.',

	// Preferences form
	pref_dietary: 'Dietary preference',
	pref_no_preference: 'No preference',
	pref_time_budget: 'Time budget',
	pref_household: 'Household size',
	pref_allergies: 'Allergies',
	pref_allergy_placeholder: 'e.g. peanuts',
	pref_add: 'Add',
	pref_remove_allergy: 'Remove {allergy}',
	pref_saved: 'Preferences saved.',
	pref_save: 'Save preferences',
	dietary_omnivore: 'Omnivore',
	dietary_vegetarian: 'Vegetarian',
	dietary_vegan: 'Vegan',
	time_budget_quick: 'Quick',
	time_budget_normal: 'Normal',
	time_budget_extended: 'Extended',

	// User tab
	user_title: 'User',
	user_preferences_title: 'Preferences',
	user_preferences_desc: 'Used to tailor recipe suggestions.',
	user_language_title: 'Language',
	user_language_desc: 'Sets the language of the app and AI-generated content.',
	user_account_title: 'Account',
	user_email: 'Email',
	user_change_password: 'Change password',
	user_current_password: 'Current password',
	user_new_password: 'New password',
	user_confirm_new_password: 'Confirm new password',
	user_password_changed: 'Password changed.',
	user_update_password: 'Update password',
	user_logout: 'Log out',
	user_danger_title: 'Danger zone',
	user_danger_desc: 'Permanently delete your account and all of your data.',
	user_confirm_password: 'Confirm your password',
	user_delete_account: 'Delete account',
	user_delete_account_title: 'Delete your account?',
	user_delete_account_desc:
		'This permanently deletes your account and all your recipes, inventory, and preferences. This cannot be undone.',

	// Chat panel
	chat_empty: 'Ask about substitutions, scaling, or technique — or ask to change the recipe.',
	chat_placeholder: 'e.g. how do I make this vegan?',
	chat_message_label: 'Message',
	chat_send: 'Send',
	chat_error: 'Chat is temporarily unavailable. Please try again.',
	chat_error_failed: 'Chat failed. Please try again.',

	// Recipe edit form
	edit_title: 'Title',
	edit_summary: 'Summary',
	edit_servings: 'Servings',
	edit_prep: 'Prep (min)',
	edit_ingredients: 'Ingredients',
	edit_steps: 'Steps',
	edit_ingredient_name: 'Name',
	edit_ingredient_name_label: 'Ingredient name',
	edit_ingredient_qty: 'Qty',
	edit_ingredient_amount_label: 'Amount',
	edit_ingredient_unit: 'Unit',
	edit_remove_ingredient: 'Remove ingredient',
	edit_add_ingredient: 'Add ingredient',
	edit_step_placeholder: 'Describe this step',
	edit_step_label: 'Step {number}',
	edit_remove_step: 'Remove step',
	edit_add_step: 'Add step',
	edit_check_fields: 'Please check the recipe fields.',

	// Footer / legal
	footer_about: 'About',
	footer_imprint: 'Imprint',
	footer_privacy: 'Privacy',
	user_legal: 'Legal',

	// Auth
	landing_tagline: 'Your AI cooking companion — turns your fridge into recipes inspired by the planetary health diet.',
	auth_slogan: 'Your AI cooking companion for planetary health diet',
	login_title: 'Login',
	login_email: 'Email',
	login_password: 'Password',
	login_submit: 'Login',
	login_account_deleted: 'Your account has been deleted.',
	login_no_account: 'No account yet?',
	register_title: 'Register',
	register_name: 'Name',
	register_submit: 'Register',
	register_confirm_password: 'Confirm password',
	register_have_account: 'Already have an account?',
	auth_show_password: 'Show password',
	auth_hide_password: 'Hide password',
	auth_email_invalid: 'Enter a valid email address.',
	auth_password_required: 'Password is required.',
	auth_password_too_short: 'Password must be at least 8 characters.',
	auth_passwords_no_match: 'Passwords do not match.',
	auth_name_required: 'Name is required.',

	// Server-side form-action messages
	auth_credentials_required: 'Valid Email and password are required.',
	auth_register_required: 'Name, email and password are required.',
	account_not_signed_in: 'Not signed in.',

	// Email verification banner
	verify_banner_text: 'Please verify your email address.',
	verify_banner_resend: 'Resend email',
	verify_banner_sent: 'Email sent — check your inbox',
	verify_banner_refresh: 'Already verified? Reload the page.',

	// Password reset
	forgot_password_title: 'Forgot password',
	forgot_password_intro: 'Enter your account email and we will send you a reset link.',
	forgot_password_submit: 'Send reset link',
	forgot_password_sent: 'If an account exists for this address, we sent a reset link. Check your inbox.',
	forgot_password_throttled: 'Please wait a minute before trying again.',
	reset_password_title: 'Set a new password',
	reset_password_submit: 'Save new password',
	reset_invalid_token: 'This reset link is invalid or has expired.',
	login_forgot_password: 'Forgot password?',
	login_reset_done: 'Password updated — sign in with your new password.',

	// Change email
	change_email_title: 'Change email',
	change_email_new_label: 'New email address',
	change_email_submit: 'Change email',
	change_email_check_inbox: "Check the new address's inbox to confirm.",
	change_email_confirm_current: 'We sent a confirmation link to your current address. Confirm there first; the new address then gets its own link.',
	change_email_current: 'Current email',
	user_email_verified: 'Verified',
	user_email_unverified: 'Unverified'
} as const;

export type MessageKey = keyof typeof en;

const de: Record<MessageKey, string> = {
	// Navigation
	nav_recipes: 'Rezepte',
	nav_inventory: 'Vorrat',
	nav_cook: 'Kochen',
	nav_user: 'Profil',

	// Shared / reusable
	common_cancel: 'Abbrechen',
	common_save_changes: 'Änderungen speichern',
	common_saving: 'Speichern…',
	common_loading: 'Wird geladen…',
	common_minutes: '{count} Min.',
	common_could_not_save: 'Speichern fehlgeschlagen. Bitte erneut versuchen.',
	common_invalid_input: 'Ungültige Eingabe',

	// Recipes list
	recipes_title: 'Rezepte',
	recipes_search_placeholder: 'Rezepte suchen…',
	recipes_search_label: 'Rezepte suchen',
	recipes_none_match: 'Keine Rezepte passen zu „{query}“.',

	// Recipe card / detail
	recipe_servings_count: '{count} Portionen',
	recipe_back_to_recipes: 'Rezepte',
	recipe_edit: 'Bearbeiten',
	recipe_delete: 'Löschen',
	recipe_deleting: 'Wird gelöscht…',
	recipe_delete_title: 'Dieses Rezept löschen?',
	recipe_delete_desc:
		'Dadurch werden „{title}“ und seine Zutaten dauerhaft gelöscht. Dies kann nicht rückgängig gemacht werden.',
	recipe_delete_error: 'Rezept konnte nicht gelöscht werden. Bitte erneut versuchen.',
	recipe_ingredients: 'Zutaten',
	recipe_no_ingredients: 'Keine Zutaten angegeben.',
	recipe_steps: 'Schritte',
	recipe_no_steps: 'Keine Schritte angegeben.',
	recipe_ask: 'Frag zu diesem Rezept',
	recipe_share: 'Teilen',
	recipe_sharing: 'Wird geteilt…',
	recipe_share_shared: 'Freigabelink geöffnet.',
	recipe_share_ready: 'Freigabelink ist zum Kopieren bereit.',
	recipe_share_copied: 'Freigabelink kopiert.',
	recipe_share_copy: 'Kopieren',
	recipe_share_error: 'Rezept konnte nicht geteilt werden. Bitte erneut versuchen.',
	recipe_share_active: 'Alle mit diesem Link können dieses Rezept ansehen.',
	recipe_share_revoke: 'Widerrufen',
	recipe_share_revoking: 'Wird widerrufen…',
	recipe_share_revoked: 'Freigabelink widerrufen.',
	recipe_share_revoke_title: 'Diesen Freigabelink widerrufen?',
	recipe_share_revoke_desc: 'Alle, die den aktuellen Link verwenden, können dieses Rezept nicht mehr ansehen.',
	recipe_share_use_title: 'Dieses Rezept selbst verwenden',
	recipe_share_anonymous_desc: 'Erstelle ein kostenloses Konto, um dieses Rezept zu deinen Rezepten hinzuzufügen und persönliche Funktionen zu nutzen.',
	recipe_share_visitor_desc: 'Erstelle eine private Kopie in deinen Rezepten. Änderungen am Original wirken sich nicht auf deine Kopie aus.',
	recipe_share_owner_desc: 'Dies ist dein Rezept. Öffne es, um alle persönlichen Funktionen zu nutzen.',
	recipe_share_register: 'Kostenloses Konto erstellen',
	recipe_share_import: 'Zu meinen Rezepten hinzufügen',
	recipe_share_importing: 'Wird hinzugefügt…',
	recipe_share_import_error: 'Rezept konnte nicht hinzugefügt werden. Bitte erneut versuchen.',
	recipe_share_open: 'In meinen Rezepten öffnen',

	// Cook
	cook_title: 'Kochen',
	cook_mood: 'Worauf hast du Lust?',
	cook_intent_use_inventory: 'Meinen Vorrat nutzen',
	cook_intent_budget: 'Günstig',
	cook_intent_explore: 'Etwas Neues entdecken',
	cook_prompt_placeholder: 'z. B. etwas mit Linsen, ohne Ofen (optional)',
	cook_prompt_label: 'Optionaler Wunsch',
	cook_generating: 'Wird erstellt…',
	cook_generate: 'Erstellen',
	cook_inventory_hint_pre: 'Füge Einträge zu deinem',
	cook_inventory_hint_post: 'hinzu für passendere Ergebnisse.',
	cook_prefs_hint_pre: 'Lege deine',
	cook_prefs_hint_link: 'Einstellungen',
	cook_prefs_hint_post: 'fest für besser passende Rezepte.',
	cook_generating_recipes: 'Deine Rezepte werden erstellt…',
	cook_generating_count: '{count} Rezepte werden erstellt… das kann ein paar Sekunden dauern.',
	cook_your_recipes: 'Deine Rezepte',
	cook_demo_badge: 'Demo-Rezepte (kein KI-Schlüssel)',
	cook_saved_hint: 'Diese werden in deinem Rezepte-Tab gespeichert.',
	cook_error: 'Die Rezepterstellung ist vorübergehend nicht verfügbar. Bitte erneut versuchen.',
	cook_error_failed: 'Rezepterstellung fehlgeschlagen. Bitte erneut versuchen.',

	// Inventory
	inventory_title: 'Vorrat',
	inventory_add_item: 'Eintrag hinzufügen',
	inventory_add_item_button: 'Hinzufügen',
	inventory_your_pantry: 'Deine Vorräte',
	inventory_empty: 'Noch nichts. Füge oben deinen ersten Eintrag hinzu.',
	inventory_edit_item: 'Eintrag bearbeiten',
	inventory_edit_aria: '{name} bearbeiten',
	inventory_delete_aria: '{name} löschen',

	// Inventory form
	form_name: 'Name',
	form_name_placeholder: 'z. B. Tomaten',
	form_quantity: 'Menge',
	form_unit: 'Einheit',
	form_quantity_nan: 'Menge muss eine Zahl sein.',

	// Inventory smart input (ADR 0008)
	inventory_smart_label: 'Schnell hinzufügen',
	inventory_smart_placeholder: 'z. B. 500 ml Olivenöl',
	inventory_smart_hint: 'Menge, Einheit und Name zusammen eingeben — wir trennen es.',
	inventory_smart_searching: 'Suche…',
	inventory_smart_no_matches: 'Keine passenden Zutaten',

	// Fridge-photo scan (ADR 0011)
	inventory_scan_button: 'Kühlschrank scannen',
	inventory_scan_scanning: 'Scanne…',
	inventory_scan_review_title: 'Erkannte Artikel prüfen',
	inventory_scan_hint: 'Namen sind aus deinem Foto vorausgefüllt. Mengen ergänzen, Namen korrigieren, dann hinzufügen.',
	inventory_scan_add_all: 'Alle hinzufügen',
	inventory_scan_adding: 'Füge hinzu…',
	inventory_scan_count_unit: 'Stück',
	inventory_scan_remove_aria: '{name} entfernen',
	inventory_scan_confidence_low: 'Niedrige Sicherheit',
	inventory_scan_low_hint: 'Einige Artikel waren schwer zu erkennen — prüfe sie oder ergänze Fehlendes von Hand.',
	inventory_scan_empty: 'Keine Artikel erkannt. Füge sie oben von Hand hinzu.',
	inventory_scan_error: 'Das Foto konnte nicht gescannt werden. Bitte erneut versuchen.',
	inventory_scan_demo_badge: 'Demo-Scan (kein KI-Schlüssel)',

	// Attribution (CC BY 4.0)
	credits_ingredient_data:
		'Zutatendaten: Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut, CC BY 4.0.',

	// Preferences form
	pref_dietary: 'Ernährungsweise',
	pref_no_preference: 'Keine Präferenz',
	pref_time_budget: 'Zeitbudget',
	pref_household: 'Haushaltsgröße',
	pref_allergies: 'Allergien',
	pref_allergy_placeholder: 'z. B. Erdnüsse',
	pref_add: 'Hinzufügen',
	pref_remove_allergy: '{allergy} entfernen',
	pref_saved: 'Einstellungen gespeichert.',
	pref_save: 'Einstellungen speichern',
	dietary_omnivore: 'Allesesser',
	dietary_vegetarian: 'Vegetarisch',
	dietary_vegan: 'Vegan',
	time_budget_quick: 'Schnell',
	time_budget_normal: 'Normal',
	time_budget_extended: 'Ausgiebig',

	// User tab
	user_title: 'Profil',
	user_preferences_title: 'Einstellungen',
	user_preferences_desc: 'Werden genutzt, um Rezeptvorschläge anzupassen.',
	user_language_title: 'Sprache',
	user_language_desc: 'Legt die Sprache der App und der KI-Inhalte fest.',
	user_account_title: 'Konto',
	user_email: 'E-Mail',
	user_change_password: 'Passwort ändern',
	user_current_password: 'Aktuelles Passwort',
	user_new_password: 'Neues Passwort',
	user_confirm_new_password: 'Neues Passwort bestätigen',
	user_password_changed: 'Passwort geändert.',
	user_update_password: 'Passwort aktualisieren',
	user_logout: 'Abmelden',
	user_danger_title: 'Gefahrenzone',
	user_danger_desc: 'Lösche dein Konto und alle deine Daten dauerhaft.',
	user_confirm_password: 'Bestätige dein Passwort',
	user_delete_account: 'Konto löschen',
	user_delete_account_title: 'Konto löschen?',
	user_delete_account_desc:
		'Dadurch werden dein Konto und alle deine Rezepte, Vorräte und Einstellungen dauerhaft gelöscht. Dies kann nicht rückgängig gemacht werden.',

	// Chat panel
	chat_empty: 'Frag nach Alternativen, Mengen oder Technik — oder bitte um eine Änderung des Rezepts.',
	chat_placeholder: 'z. B. wie mache ich das vegan?',
	chat_message_label: 'Nachricht',
	chat_send: 'Senden',
	chat_error: 'Der Chat ist vorübergehend nicht verfügbar. Bitte erneut versuchen.',
	chat_error_failed: 'Chat fehlgeschlagen. Bitte erneut versuchen.',

	// Recipe edit form
	edit_title: 'Titel',
	edit_summary: 'Zusammenfassung',
	edit_servings: 'Portionen',
	edit_prep: 'Zubereitung (Min.)',
	edit_ingredients: 'Zutaten',
	edit_steps: 'Schritte',
	edit_ingredient_name: 'Name',
	edit_ingredient_name_label: 'Zutatenname',
	edit_ingredient_qty: 'Menge',
	edit_ingredient_amount_label: 'Menge',
	edit_ingredient_unit: 'Einheit',
	edit_remove_ingredient: 'Zutat entfernen',
	edit_add_ingredient: 'Zutat hinzufügen',
	edit_step_placeholder: 'Beschreibe diesen Schritt',
	edit_step_label: 'Schritt {number}',
	edit_remove_step: 'Schritt entfernen',
	edit_add_step: 'Schritt hinzufügen',
	edit_check_fields: 'Bitte überprüfe die Rezeptfelder.',

	// Footer / legal
	footer_about: 'Über',
	footer_imprint: 'Impressum',
	footer_privacy: 'Datenschutz',
	user_legal: 'Rechtliches',

	// Auth
	landing_tagline: 'Dein KI-Kochbegleiter — macht aus deinem Kühlschrank Leckeres inspiriert von Planetary Health Diet.',
	auth_slogan: 'Dein KI-Kochbegleiter für die Planetary Health Diet',
	login_title: 'Anmelden',
	login_email: 'E-Mail',
	login_password: 'Passwort',
	login_submit: 'Anmelden',
	login_account_deleted: 'Dein Konto wurde gelöscht.',
	login_no_account: 'Noch kein Konto?',
	register_title: 'Registrieren',
	register_name: 'Name',
	register_submit: 'Registrieren',
	register_confirm_password: 'Passwort bestätigen',
	register_have_account: 'Bereits ein Konto?',
	auth_show_password: 'Passwort anzeigen',
	auth_hide_password: 'Passwort verbergen',
	auth_email_invalid: 'Gib eine gültige E-Mail-Adresse ein.',
	auth_password_required: 'Passwort ist erforderlich.',
	auth_password_too_short: 'Passwort muss mindestens 8 Zeichen lang sein.',
	auth_passwords_no_match: 'Passwörter stimmen nicht überein.',
	auth_name_required: 'Name ist erforderlich.',

	// Server-side form-action messages
	auth_credentials_required: 'Gültige E-Mail und Passwort sind erforderlich.',
	auth_register_required: 'Name, E-Mail und Passwort sind erforderlich.',
	account_not_signed_in: 'Nicht angemeldet.',

	// Email verification banner
	verify_banner_text: 'Bitte bestätige deine E-Mail-Adresse.',
	verify_banner_resend: 'E-Mail erneut senden',
	verify_banner_sent: 'E-Mail gesendet — sieh in deinem Postfach nach',
	verify_banner_refresh: 'Schon bestätigt? Lade die Seite neu.',

	// Password reset
	forgot_password_title: 'Passwort vergessen',
	forgot_password_intro: 'Gib deine Konto-E-Mail ein und wir senden dir einen Link zum Zurücksetzen.',
	forgot_password_submit: 'Link senden',
	forgot_password_sent: 'Falls ein Konto mit dieser Adresse existiert, haben wir einen Link gesendet. Sieh in deinem Postfach nach.',
	forgot_password_throttled: 'Bitte warte eine Minute, bevor du es erneut versuchst.',
	reset_password_title: 'Neues Passwort festlegen',
	reset_password_submit: 'Neues Passwort speichern',
	reset_invalid_token: 'Dieser Link ist ungültig oder abgelaufen.',
	login_forgot_password: 'Passwort vergessen?',
	login_reset_done: 'Passwort aktualisiert — melde dich mit deinem neuen Passwort an.',

	// Change email
	change_email_title: 'E-Mail ändern',
	change_email_new_label: 'Neue E-Mail-Adresse',
	change_email_submit: 'E-Mail ändern',
	change_email_check_inbox: 'Sieh im Postfach der neuen Adresse nach, um sie zu bestätigen.',
	change_email_confirm_current: 'Wir haben einen Bestätigungslink an deine aktuelle Adresse gesendet. Bestätige dort zuerst; danach erhält die neue Adresse einen eigenen Link.',
	change_email_current: 'Aktuelle E-Mail',
	user_email_verified: 'Bestätigt',
	user_email_unverified: 'Unbestätigt'
};

export const messages = { en, de } satisfies Record<Locale, Record<MessageKey, string>>;
