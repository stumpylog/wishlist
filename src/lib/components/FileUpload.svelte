<script lang="ts">
    import { getFormatter } from "$lib/i18n";
    import { FileUpload, useFileUpload, type FileUploadRootProps } from "@skeletonlabs/skeleton-svelte";
    import type { ClassValue } from "svelte/elements";

    interface Props extends Pick<FileUploadRootProps, "name" | "accept"> {
        class?: ClassValue;
    }

    const { class: className, ...props }: Props = $props();
    const id = $props.id();
    const fileUpload = useFileUpload(() => ({ ...props, id }));

    export function setFile(file: File) {
        fileUpload().setFiles([file]);
    }

    const t = getFormatter();
</script>

<FileUpload.Provider class={["input-group grid-cols-[auto_1fr] items-center p-1", className]} value={fileUpload}>
    <FileUpload.Trigger class="btn btn-sm preset-filled h-fit">{$t("general.select-file")}</FileUpload.Trigger>
    <FileUpload.HiddenInput />
    <FileUpload.ItemGroup>
        <FileUpload.Context>
            {#snippet children(fileUpload)}
                {#if fileUpload().acceptedFiles.length === 1}
                    {@const file = fileUpload().acceptedFiles.at(0)!}
                    <FileUpload.Item {file}>
                        <FileUpload.ItemName class="truncate">{file.name}</FileUpload.ItemName>
                        <FileUpload.ItemDeleteTrigger />
                    </FileUpload.Item>
                {:else}
                    <span class="pl-2 text-base">
                        {$t("general.no-file-selected")}
                    </span>
                {/if}
            {/snippet}
        </FileUpload.Context>
    </FileUpload.ItemGroup>
</FileUpload.Provider>
