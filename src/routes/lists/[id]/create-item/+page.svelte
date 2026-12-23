<script lang="ts">
    import { applyAction, enhance } from "$app/forms";
    import ItemForm from "$lib/components/wishlists/ItemForm.svelte";
    import type { Item } from "$lib/generated/prisma/client";
    import type { PageProps } from "./$types";
    import { getFormatter } from "$lib/i18n";
    import { toaster } from "$lib/components/toaster";
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import Alert from "$lib/components/Alert.svelte";

    const { data }: PageProps = $props();
    const t = getFormatter();

    interface ItemLists {
        lists?: { id: string; canModify: boolean }[];
    }

    const blankItem = (listIds?: string[]): Pick<Item, "name" | "price" | "url" | "note" | "imageUrl"> & ItemLists => ({
        name: "",
        price: null,
        url: null,
        note: null,
        imageUrl: null,
        lists: listIds?.map((id) => ({ id, canModify: true }))
    });

    let itemData = $state.raw(blankItem());
    let currency: string | undefined = $state();
    let formVersion = $state(0);

    let warningHidden = $state(false);
    let saving = $state(false);

    // Start over with a new form, keeping only the choices that usually apply to the next item too
    const resetForm = async (submitted: FormData) => {
        // A shared link belongs to the item just created, so don't let the new form pick it up
        if (page.url.searchParams.has("productUrl")) {
            const url = new URL(page.url);
            url.searchParams.delete("productUrl");
            await goto(url, { replaceState: true, noScroll: true });
        }
        itemData = blankItem(submitted.getAll("lists") as string[]);
        currency = submitted.get("currency") as string;
        formVersion++;
    };
</script>

{#if data.suggestion && data.suggestionMethod === "approval" && !warningHidden}
    <Alert title={$t("wishes.heads-up")} type="info">
        {$t("wishes.approval-required", { values: { listOwner: data.list.owner.name } })}
        {#snippet actions(variant)}
            <button class={["btn btn-sm", variant]} onclick={() => (warningHidden = true)}>
                {$t("general.ok")}
            </button>
        {/snippet}
    </Alert>
{/if}

<form
    enctype="multipart/form-data"
    method="POST"
    use:enhance={({ formData, submitter }) => {
        saving = true;
        return async ({ result }) => {
            saving = false;
            if (result.type === "error") {
                toaster.error({ description: (result.error?.message as string) || $t("general.oops") });
                return;
            }
            if (result.type === "redirect") {
                toaster.info({ description: $t("wishes.item-created") });

                if (submitter?.id === "submit-stay") {
                    await resetForm(formData);
                    window.scrollTo({ top: 0 });
                    return;
                }
                return goto(result.location, { invalidateAll: true, replaceState: true });
            }
            await applyAction(result);
        };
    }}
>
    {#key formVersion}
        <ItemForm
            buttonText={$t("wishes.add-item")}
            currentList={data.list.id}
            defaultCurrency={currency ?? data.defaultCurrency}
            item={itemData}
            lists={data.lists}
            {saving}
            userId={data.user.id}
        />
    {/key}
</form>

<svelte:head>
    {#if data.list.owner.isMe}
        <title>{$t("wishes.create")}</title>
    {:else}
        <title>{$t("wishes.create-for", { values: { listOwner: data.list.owner.name } })}</title>
    {/if}
</svelte:head>
