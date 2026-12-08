<script lang="ts">
    import { Button, Label } from "flowbite-svelte";
    import SignOut from "../signin/SignOut.svelte";
    import ApiTokens from "./ApiTokens.svelte";
    import BacklineLinks from "./BacklineLinks.svelte";
    import TwoStepSettings from "./TwoStepSettings.svelte";
    import { MIN_PASSWORD_LENGTH } from "$lib/passwordPolicy";
    import PasswordInput from "$lib/components/PasswordInput.svelte";
    import NewPasswordInput from "$lib/components/NewPasswordInput.svelte";
    import ProfileDetails from "./ProfileDetails.svelte";
    import DeleteAccount from "./DeleteAccount.svelte";
    import SaveForm from "$lib/components/settings/SaveForm.svelte";
    import SettingsCard from "$lib/components/settings/SettingsCard.svelte";
    import { apiUrl } from "$lib/api";

    let { data, form } = $props();
</script>

<div class="space-y-6">
    <ProfileDetails profile={data.profile} />

    <SettingsCard title="Password">
        {#if data.profile.isDefaultAdmin}
            <p class="text-sm text-gray-700">This account's password is set in <code>config.json</code> (<code>adminPasswordHash</code>).</p>
        {:else}
            <SaveForm action="?/changePassword" label={data.profile.hasPassword ? 'Change password' : 'Set password'}>
                {#if data.profile.hasPassword}
                    <Label>Current password<PasswordInput name="currentPassword" class="mt-2" autocomplete="current-password" required /></Label>
                {/if}
                <div class="grid gap-4 md:grid-cols-2">
                    <Label>New password<NewPasswordInput name="newPassword" /></Label>
                    <Label>Repeat new password<PasswordInput name="confirmPassword" class="mt-2" autocomplete="new-password" minlength={MIN_PASSWORD_LENGTH} required /></Label>
                </div>
                <p class="text-[13px] text-gray-500">You will be signed out on all devices.</p>
            </SaveForm>
        {/if}
    </SettingsCard>

    <TwoStepSettings enabled={data.profile.twoStepEnabled} setup={data.twoStepSetup} hasPassword={data.profile.hasPassword} error={form?.twoStepError} />

    <ApiTokens tokens={data.tokens} created={form?.token} error={form?.tokenError} />

    <BacklineLinks links={data.backlineLinks} />

    <SettingsCard title="Sign out">
        <div class="flex flex-wrap gap-3">
            <SignOut options={{ redirectTo: '/signin' }} />
            <form method="POST" action="?/signOutEverywhere">
                <Button color="light" type="submit">Sign out everywhere</Button>
            </form>
        </div>
    </SettingsCard>

    <SettingsCard title="Your data">
        <p class="text-sm text-gray-700">Your account, profile, bands and what you added, as JSON. Band owners export each band's content in its settings.</p>
        <Button href={apiUrl('GET /me/export')} color="light" class="w-fit" download>Download your data</Button>
    </SettingsCard>

    {#if !data.profile.isDefaultAdmin}
        <DeleteAccount error={form?.deleteError} />
    {/if}
</div>
