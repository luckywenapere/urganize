# Say Chappi, not AI: every string (issue #1554)

Swept `apps/web` on origin/main at v1.315.0, 5 Dec 2026. Code names (urgans_* tables, /dashboard/urgans, UrgansPanel) do not change.

**The rule:** when "AI" means the assistant (you ask it, it answers, it did something), it becomes **Chappi**. When it means the technology (privacy consent, "our AI partners", bring your own AI on WhatsApp, admin and log lines), it stays **AI**.

Counts: 188 strings become Chappi, 16 credit strings wait on your call, 38 stay AI, 30 admin-only lines stay as they are.

## The ones on Ask Chappi and the floating box (fix 7 in the audit)

| Now | Proposed | Where |
|---|---|---|
| AI | Chappi (the browser tab, `app/dashboard/urgans/page.tsx`, becomes "Ask Chappi" to match the nav) | `app/dashboard/urgans/page.tsx:8`, `app/locked/urgans/UrgansHubClient.tsx:74`, `components/artists/plan-loop/PlanLoop.tsx:100`, `components/chappi/voice/VoiceSheet.tsx:267`, `components/front-desk/AskAboutPitch.tsx:244`, `components/front-desk/TeachUrgAns.tsx:279`, `components/front-desk/parts.tsx:202`, `components/planner/AutoPlanCard.tsx:107`, `components/planner/PlanBuiltBanner.tsx:219`, `components/team-chat/TeamChat.tsx:540`, `lib/app-pages.ts:112`, `lib/help-copy.ts:279`, `lib/home/record-ask.ts:169`, `lib/release-brief.ts:61`, `lib/settings-desk.ts:39`, `lib/settings-nav.ts:52`, `lib/team-chat-server.ts:180`, `lib/team-chat-server.ts:186`, `lib/team-chat.ts:33` |
| Ask AI… | Ask Chappi… | `components/chappi/ChappiConversation.tsx:1658` |
| Message AI | Message Chappi | `components/chappi/ChappiConversation.tsx:1660`, `components/home/HomeAskBar.tsx:292` |
| Talk to AI | Talk to Chappi | `components/chappi/ChappiConversation.tsx:1677`, `components/chappi/voice/TalkButton.tsx:23`, `components/chappi/voice/TalkButton.tsx:24`, `components/chappi/voice/VoiceSheet.tsx:122`, `components/chappi/voice/VoiceSheet.tsx:263`, `components/home-desktop/HomeChatCard.tsx:342`, `components/home/HomeAskBar.tsx:305`, `lib/urgans-voice-realtime.ts:192` |
| AI can see all your artists and rollouts | Chappi can see all your artists and rollouts | `components/chappi/UrgansSessionsLayout.tsx:278` |
| What AI did | What Chappi did | `components/chappi/UrgansSessionsLayout.tsx:293`, `components/urgans-activity/UrgansActivityView.tsx:10` |
| Ask AI | Ask Chappi | `components/home-desktop/HomeChatCard.tsx:269`, `components/team-chat/TeamChat.tsx:994` |
| Search or ask AI | Search or ask Chappi | `components/shell/CommandBar.tsx:194`, `components/shell/TopNav.tsx:183` |
| Ask AI, just you | Ask Chappi, just you | `components/shell/swipe/SwipeFrame.tsx:285` |
| AI can get things wrong. Check anything important. | Chappi can get things wrong. Check anything important. | `lib/chappi/ai-disclaimer.ts:4` |

## The Rollouts link

`/dashboard/sessions` is the list of **rollout chats** (one chat per rollout). On a computer those chats sit in Ask Chappi's left column, so the link opens Ask Chappi. The target is right; the label is wrong: "Rollouts" reads like your list of rollouts, which now opens from each artist's page.

| Now | Proposed | Where |
|---|---|---|
| Rollouts (top bar, phone tab, button on Ask Chappi) | Rollout chats | `lib/shell-nav.ts:217`, `lib/shell-nav.ts:297`, `lib/swipe-nav.ts:46`, `components/shell/swipe/UrgAnsPane.tsx:173`, `app/dashboard/sessions/page.tsx:8` |

## Credits (your call)

Credits pay for Chappi **and** for curator pitches, so "Chappi credits" would be wrong on the pitch screens. Recommended: just **credits** ("You have 120 credits left", "Credits" page). The table shows the recommended wording; the other choice is to swap "AI" for "Chappi".

| Now | Proposed | Where |
|---|---|---|
| Your plan pays for extra credits one at a time. Set a monthly cap on the AI credits page. | Your plan pays for extra credits one at a time. Set a monthly cap on the Credits page. | `app/api/credits/checkout/route.ts:79` |
| AI credits | Credits | `app/dashboard/credits/CreditsPageClient.tsx:125`, `app/dashboard/credits/page.tsx:6`, `app/locked/urgans/page.tsx:7`, `components/settings/desk/CreditsDesk.tsx:67`, `components/settings/desk/PlanRows.tsx:61`, `components/settings/desk/PlanRows.tsx:64`, `lib/self-serve.ts:170`, `lib/settings-desk.ts:38` |
| ${plan.urgansMonthlyCredits} AI credits every month | ${plan.urgansMonthlyCredits} credits every month | `app/dayzero/callback/DayzeroCallbackClient.tsx:55` |
| Your AI credits | Your credits | `app/locked/urgans/UrgansHubClient.tsx:84` |
| Writing the brief uses AI credits. | Writing the brief uses credits. | `components/chappi/ChappiIdeasCard.tsx:222`, `components/workspace/RolloutIdeasCard.tsx:805`, `components/workspace/RolloutIdeasCard.tsx:945` |
| Card check for AI credits | Card check for credits | `lib/addons-server.ts:553` |
| AI credits a month | credits a month | `lib/checkout-plan-rows.ts:45` |
| You are out of AI credits. | You are out of credits. | `lib/credits/copy.ts:59` |
| This uses about ${credits} AI credits. | This uses about ${credits} credits. | `lib/credits/copy.ts:86` |
| This uses up to ${EMBEDDED_HOLD_CREDITS} AI credits. | This uses up to ${EMBEDDED_HOLD_CREDITS} credits. | `lib/credits/copy.ts:87` |
| This needs up to ${input.needed} AI credits and you have ${left}.${next ? | This needs up to ${input.needed} credits and you have ${left}.${next ? | `lib/credits/copy.ts:110` |
| You have used all your AI credits. | You have used all your credits. | `lib/credits/copy.ts:118` |
| ${plural(safe, 'AI credit', 'AI credits')} left. | ${plural(safe, 'credit', 'credits')} left. | `lib/credits/copy.ts:119` |
| You've hit your ${naira(state.capKobo)} cap for this month. AI is paused until ${monthDay}. The owner can raise the cap on the AI credits page. | You've hit your ${naira(state.capKobo)} cap for this month. Chappi is paused until ${monthDay}. The owner can raise the cap on the Credits page. | `lib/credits/overage.ts:97` |
| You are out of AI credits. Quick commands still work. To keep going, the owner can set a monthly cap on the AI credits page.${next} | You are out of credits. Quick commands still work. To keep going, the owner can set a monthly cap on the Credits page.${next} | `lib/credits/overage.ts:103` |
| ${PRICING_TIERS[plan.tier].urgansMonthlyCredits.toLocaleString('en-US')} AI credits a month, up from ${from.urgansMonthlyCredits.toLocaleString('en-US')} on ${from.label}. | ${PRICING_TIERS[plan.tier].urgansMonthlyCredits.toLocaleString('en-US')} credits a month, up from ${from.urgansMonthlyCredits.toLocaleString('en-US')} on ${from.label}. | `lib/wall-plan.ts:133` |

## Everything else that becomes Chappi

| Now | Proposed | Where |
|---|---|---|
| The AI could not read it right now. Try again in a moment. | Chappi could not read it right now. Try again in a moment. | `app/api/feedback/projects/[projectId]/tracks/[trackId]/report/route.ts:164`, `app/api/feedback/projects/[projectId]/tracks/[trackId]/report/route.ts:167` |
| AI isn't available right now. Your notes are already sorted. | Chappi isn't available right now. Your notes are already sorted. | `app/api/notes/import/sort/route.ts:64` |
| You've used AI a lot today. Try again tomorrow. | You've used Chappi a lot today. Try again tomorrow. | `app/api/notes/import/sort/route.ts:80` |
| AI answered in a shape we could not read. | Chappi answered in a shape we could not read. | `app/api/notes/import/sort/route.ts:112`, `lib/chappi/morning-brief-server.ts:126`, `lib/code-finder/server.ts:121`, `lib/crm/server.ts:300` |
| AI could not sort that just now. Your notes are still sorted by the basics. | Chappi could not sort that just now. Your notes are still sorted by the basics. | `app/api/notes/import/sort/route.ts:141` |
| AI returned no usable text. | Chappi could not write that. Try again. | `app/api/releases/[releaseId]/generate-status/route.ts:297`, `app/api/releases/[releaseId]/generate-status/route.ts:306` |
| AI can update this plan for you on ${planLabel}. | Chappi can update this plan for you on ${planLabel}. | `app/api/releases/[releaseId]/ideas/changes/route.ts:69` |
| AI can plan this rollout for you on ${planLabel}. | Chappi can plan this rollout for you on ${planLabel}. | `app/api/releases/[releaseId]/plan/v2/route.ts:101` |
| Could not load what AI did. | Could not load what Chappi did. | `app/api/urgans/activity/route.ts:86`, `components/urgans-activity/UrgansActivityList.tsx:66` |
| Tag @AI in your message to ask it. | Tag @Chappi in your message to ask it. | `app/api/urgans/route.ts:208` |
| You need a team to talk to AI. | You need a team to talk to Chappi. | `app/api/urgans/voice/_shared.ts:42` |
| Teach AI | Teach Chappi | `app/curator/front-desk/page.tsx:4`, `components/front-desk/TeachUrgAns.tsx:324` |
| Add the first song, or tell the AI what it is about. | Add the first song, or tell Chappi what it is about. | `app/dashboard/[artistId]/ArtistPageClient.tsx:245` |
| The AI could not read it right now. | Chappi could not read it right now. | `app/dashboard/[artistId]/feedback/[projectId]/[trackId]/ReportPageClient.tsx:34` |
| Summary by AI | Summary by Chappi | `app/dashboard/[artistId]/feedback/[projectId]/[trackId]/ReportPageClient.tsx:97` |
| Written out by AI from the voice note | Written out by Chappi from the voice note | `app/dashboard/[artistId]/feedback/[projectId]/[trackId]/ReportPageClient.tsx:339` |
| What it is about, the sound, who is on it. The AI reads it too. | What it is about, the sound, who is on it. Chappi reads it too. | `app/dashboard/[artistId]/projects/[projectId]/ProjectPageClient.tsx:1518` |
| AI could not write that just now. | Chappi could not write that just now. | `app/dashboard/press-kits/[artistId]/PressKitPageClient.tsx:415` |
| Could not reach AI. Check your connection and try again. | Could not reach Chappi. Check your connection and try again. | `app/dashboard/press-kits/[artistId]/PressKitPageClient.tsx:427` |
| You have ${Math.max(0, Math.floor(balance))} AI ${Math.max(0, Math.floor(balance)) === 1 ? 'credit' : 'credits'}. | You have ${Math.max(0, Math.floor(balance))} Chappi ${Math.max(0, Math.floor(balance)) === 1 ? 'credit' : 'credits'}. | `app/locked/urgans/UrgansHubClient.tsx:85` |
| You have used this month’s AI actions. | You have used this month’s Chappi actions. | `components/app/UrgansUsageStrip.tsx:66` |
| AI: ${left} ${left === 1 ? 'action' : 'actions'} left this month. | Chappi: ${left} ${left === 1 ? 'action' : 'actions'} left this month. | `components/app/UrgansUsageStrip.tsx:67` |
| Pick a record and the AI builds the plan. | Pick a record and Chappi builds the plan. | `components/artists/FirstArtistDesk.tsx:41` |
| Ask the AI | Ask Chappi | `components/artists/FirstArtistDesk.tsx:43` |
| Tell AI what happened | Tell Chappi what happened | `components/between-releases/BetweenReleaseCards.tsx:41`, `components/tasks/TaskOutcomeSheet.tsx:281` |
| Or use AI on credits. You have ${left.toLocaleString('en-US')} left. | Or use Chappi on credits. You have ${left.toLocaleString('en-US')} left. | `components/billing/WallUrgansCard.tsx:41` |
| Or use AI on credits, and pay as you go. | Or use Chappi on credits, and pay as you go. | `components/billing/WallUrgansCard.tsx:42` |
| Open AI | Open Chappi | `components/billing/WallUrgansCard.tsx:48` |
| AI assistant | Chappi | `components/chappi/ChappiSidePanel.tsx:76`, `components/shell/FloatingUrgAns.tsx:58` |
| Open AI full page | Open Chappi full page | `components/chappi/ChappiSidePanel.tsx:106` |
| Close AI | Close Chappi | `components/chappi/ChappiSidePanel.tsx:115` |
| Saved. The AI will use it in your answers. | Saved. Chappi will use it in your answers. | `components/chappi/PlaybookLessonCard.tsx:85` |
| Allow the microphone to talk to AI. | Allow the microphone to talk to Chappi. | `components/chappi/useVoiceInput.ts:63` |
| AI can&apos;t hear you | Chappi can&apos;t hear you | `components/chappi/voice/VoiceSheet.tsx:140` |
| On it, AI is working… | On it, Chappi is working… | `components/chappi/voice/VoiceSheet.tsx:214` |
| Off. AI stops until ${day(state.nextGrantAt)}. Turn on to pay | Off. Chappi stops until ${day(state.nextGrantAt)}. Turn on to pay | `components/credits/CreditCap.tsx:244` |
| Ask AI about this pitch | Ask Chappi about this pitch | `components/front-desk/AskAboutPitch.tsx:251` |
| Only the questions AI couldn’t answer. | Only the questions Chappi couldn’t answer. | `components/front-desk/CuratorDesk.tsx:69` |
| AI answered every question from your terms. | Chappi answered every question from your terms. | `components/front-desk/CuratorDesk.tsx:69` |
| AI never promises beyond this | Chappi never promises beyond this | `components/front-desk/TeachUrgAns.tsx:297` |
| Answer once. AI answers artists for you. | Answer once. Chappi answers artists for you. | `components/front-desk/TeachUrgAns.tsx:325` |
| AI is answering for you. | Chappi is answering for you. | `components/front-desk/TeachUrgAns.tsx:341` |
| AI is off. Artists ask you directly. | Chappi is off. Artists ask you directly. | `components/front-desk/TeachUrgAns.tsx:341` |
| Let AI answer artists for me | Let Chappi answer artists for me | `components/front-desk/TeachUrgAns.tsx:361` |
| Send to AI | Send to Chappi | `components/home-desktop/HomeChatCard.tsx:362`, `components/home/HomeAskBar.tsx:330` |
| Message AI... | Message Chappi... | `components/home/HomeAskBar.tsx:185` |
| AI read it. Nothing needed changing. | Chappi read it. Nothing needed changing. | `components/notes/import/BringNotesDialog.tsx:344` |
| Sort again with AI | Sort again with Chappi | `components/notes/import/BringNotesDialog.tsx:740` |
| Sort with AI | Sort with Chappi | `components/notes/import/BringNotesDialog.tsx:741` |
| Better labels, skips small talk, spots dates. This sends the text shown here to AI to read. It is not saved. | Better labels, skips small talk, spots dates. This sends the text shown here to Chappi to read. It is not saved. | `components/notes/import/BringNotesDialog.tsx:746` |
| What AI built | What Chappi built | `components/planner/PlanBuiltBanner.tsx:238` |
| AI planner | Chappi | `components/planner/PlanBuiltBanner.tsx:246` |
| Added by AI | Added by Chappi | `components/planner/PlanBuiltBanner.tsx:272` |
| AI is building your plan. | Chappi is building your plan. | `components/planner/PlanReleaseCard.tsx:53` |
| AI could not read your notes just now. | Chappi could not read your notes just now. | `components/planner/PlanReleaseCard.tsx:58` |
| Turn on AI to build a plan. You can also add the activities yourself. | Turn on Chappi to build a plan. You can also add the activities yourself. | `components/planner/PlannerIntakeModal.tsx:382` |
| AI could not write the plan. Try again. | Chappi could not write the plan. Try again. | `components/planner/PlannerV2Modal.tsx:477` |
| Could not reach AI. Try again. | Could not reach Chappi. Try again. | `components/planner/PlannerV2Modal.tsx:497`, `lib/urgans-actions/client.ts:469` |
| Anything AI should know? (optional) | Anything Chappi should know? (optional) | `components/planner/PlannerV2Modal.tsx:776` |
| Plan with AI | Plan with Chappi | `components/planner/PlannerV2Modal.tsx:922` |
| AI is building it around your answers. About half a minute. | Chappi is building it around your answers. About half a minute. | `components/planner/PlannerV2Modal.tsx:1025` |
| AI uses this in the plan and in status updates. | Chappi uses this in the plan and in status updates. | `components/planner/intake-steps.tsx:185` |
| AI sizes the promo work to match, and drops what you cannot fund. | Chappi sizes the promo work to match, and drops what you cannot fund. | `components/planner/intake-steps.tsx:482` |
| AI on ${title} | Chappi on ${title} | `components/records/ProjectChatSheet.tsx:48` |
| Plan it with AI. A few questions, then a draft rollout you can edit before anything is scheduled. | Plan it with Chappi. A few questions, then a draft rollout you can edit before anything is scheduled. | `components/releases/CreateReleaseModal.tsx:556` |
| Written by AI. Change anything. | Written by Chappi. Change anything. | `components/releases/PitchKitSection.tsx:623` |
| A hint for AI | A hint for Chappi | `components/releases/PitchKitSection.tsx:816` |
| When you mark a task done, AI asks how it went. One tap to answer, one tap to skip. | When you mark a task done, Chappi asks how it went. One tap to answer, one tap to skip. | `components/settings/TaskCheckInSection.tsx:50` |
| AI will not ask how tasks went. | Chappi will not ask how tasks went. | `components/settings/TaskCheckInSection.tsx:51` |
| Tell AI about your team once, and it stops asking. | Tell Chappi about your team once, and it stops asking. | `components/settings/TeamBriefSection.tsx:188` |
| Your team lead keeps this up to date. AI reads it on every question you ask. | Your team lead keeps this up to date. Chappi reads it on every question you ask. | `components/settings/TeamBriefSection.tsx:189` |
| Urganize AI will answer replies. | Chappi will answer replies. | `components/settings/WhatsappChasingSection.tsx:216` |
| Key removed. Urganize AI will answer replies. | Key removed. Chappi will answer replies. | `components/settings/WhatsappChasingSection.tsx:220` |
| Urganize AI | Chappi | `components/settings/WhatsappChasingSection.tsx:374`, `lib/email/registry.ts:288` |
| What AI knows about your team, and how it chases people. | What Chappi knows about your team, and how it chases people. | `components/settings/desk/AccountDesk.tsx:37` |
| What AI has done for you, and what it cost. | What Chappi has done for you, and what it cost. | `components/settings/desk/CreditsDesk.tsx:67` |
| Ask AI: ${query.trim()} | Ask Chappi: ${query.trim()} | `components/shell/CommandBar.tsx:106` |
| Search activities, rollouts and pages, or ask AI | Search activities, rollouts and pages, or ask Chappi | `components/shell/CommandBar.tsx:220`, `components/shell/CommandBar.tsx:221` |
| ) ? <ActionRow icon={Sparkles} label="AI" onClick={inSettings( | ) ? <ActionRow icon={Sparkles} label="Chappi" onClick={inSettings( | `components/shell/swipe/AvatarMenu.tsx:392` |
| Teach AI about your team | Teach Chappi about your team | `components/shell/swipe/SettingsRows.tsx:367`, `lib/settings-nav.ts:66` |
| Message AI about ${displayReleaseTitle(sessionTitle)}... | Message Chappi about ${displayReleaseTitle(sessionTitle)}... | `components/shell/swipe/SwipeFrame.tsx:232` |
| AI could not answer. Try again. | Chappi could not answer. Try again. | `components/team-chat/TeamChat.tsx:266` |
| AI is not available right now. | Chappi is not available right now. | `components/team-chat/TeamChat.tsx:268` |
| AI could not answer. Check your connection and try again. | Chappi could not answer. Check your connection and try again. | `components/team-chat/TeamChat.tsx:272` |
| @AI | @Chappi | `components/team-chat/TeamChat.tsx:401` |
| AI will answer this one. | Chappi will answer this one. | `components/team-chat/TeamChat.tsx:938` |
| Ask the AI to help | Ask Chappi to help | `components/team-chat/TeamChat.tsx:972` |
| Send and ask AI | Send and ask Chappi | `components/team-chat/TeamChat.tsx:1027` |
| AI is not available on your plan | Chappi is not available on your plan | `components/urgans-actions/UrgansLockedSheet.tsx:117` |
| Could not load what AI did. Check your connection. | Could not load what Chappi did. Check your connection. | `components/urgans-activity/UrgansActivityList.tsx:71` |
| Tell AI in the chat box below. Say it or type it. | Tell Chappi in the chat box below. Say it or type it. | `components/workspace/RolloutIdeasCard.tsx:744` |
| Turn on AI to use this. | Turn on Chappi to use this. | `lib/ai-consent.ts:15` |
| AI is off, so I can only run quick commands. You can turn it on in Settings. | Chappi is off, so I can only run quick commands. You can turn it on in Settings. | `lib/ai-consent.ts:67` |
| Write what AI should know. | Write what Chappi should know. | `lib/artist-facts.ts:64` |
| Change what AI remembers about ${artistName}? | Change what Chappi remembers about ${artistName}? | `lib/artist-facts.ts:165` |
| Tell AI what happened… | Tell Chappi what happened… | `lib/chappi/record-scope.ts:14` |
| AI took too long. Try again. | Chappi took too long. Try again. | `lib/chappi/routing.ts:150` |
| AI is busy. Try again in a moment. | Chappi is busy. Try again in a moment. | `lib/chappi/routing.ts:152` |
| AI is unavailable right now. | Chappi is unavailable right now. | `lib/chappi/routing.ts:154`, `lib/chappi/routing.ts:156`, `lib/chappi/routing.ts:158` |
| Created "${title}". Open it to plan the rollout with AI. | Created "${title}". Open it to plan the rollout with Chappi. | `lib/chappi/tool-families/core.ts:203` |
| AI is already building a plan for this rollout. Wait a moment, then check with get_release_plan. | Chappi is already building a plan for this rollout. Wait a moment, then check with get_release_plan. | `lib/chappi/tool-families/planner.ts:410` |
| AI could not read the typed notes just now, so nothing was created. Offer to try again with the same answers. | Chappi could not read the typed notes just now, so nothing was created. Offer to try again with the same answers. | `lib/chappi/tool-families/planner.ts:415` |
| AI is thinking. | Chappi is thinking. | `lib/chappi/transcript-announcement.ts:21` |
| Voice call with AI | Voice call with Chappi | `lib/credits/history.ts:83` |
| AI did some work | Chappi did some work | `lib/credits/history.ts:87` |
| AI chat | Chappi chat | `lib/credits/history.ts:89` |
| The AI could not read it just now. Your note is kept here. | Chappi could not read it just now. Your note is kept here. | `lib/crm/server.ts:405` |
| Your bio changed while AI was drafting. Look again before you accept. | Your bio changed while Chappi was drafting. Look again before you accept. | `lib/directory-bio.ts:86` |
| Meet your AI assistant | Meet Chappi, your assistant | `lib/email/onboarding-sequence.ts:122`, `lib/email/onboarding-sequence.ts:123` |
| AI answering “What’s overdue this week?” with two late activities, then asking “Move both to Friday?” before it changes them. | Chappi answering “What’s overdue this week?” with two late activities, then asking “Move both to Friday?” before it changes them. | `lib/email/onboarding-sequence.ts:137` |
| AI front desk: once a day, the questions artists asked a curator that AI could not answer from their terms. Never sent when there are none. | Chappi front desk: once a day, the questions artists asked a curator that Chappi could not answer from their terms. Never sent when there are none. | `lib/email/registry.ts:286` |
| AI answered ${plural(answeredCount, 'other', 'others')} from your terms. These are the ones only you can answer. | Chappi answered ${plural(answeredCount, 'other', 'others')} from your terms. These are the ones only you can answer. | `lib/email/templates/FrontDeskDigestEmail.tsx:50` |
| AI couldn’t answer these from your terms. Only you can. | Chappi couldn’t answer these from your terms. Only you can. | `lib/email/templates/FrontDeskDigestEmail.tsx:51` |
| They never expire. Use them with AI, or keep sharing your invite link to earn more. | They never expire. Use them with Chappi, or keep sharing your invite link to earn more. | `lib/email/templates/ReferralRewardEmail.tsx:24` |
| You have used all ${limit} AI actions on your plan this period. Everything else keeps working normally, and these reset when your billing period does. Upgrade to ${nextName} for ${actions === null ? 'unlimited' : | You have used all ${limit} Chappi actions on your plan this period. Everything else keeps working normally, and these reset when your billing period does. Upgrade to ${nextName} for ${actions === null ? 'unlimited' : | `lib/entitlements.ts:498` |
| You have used all ${limit} AI actions on your plan this period. Everything else keeps working normally, and these reset when your billing period does. Talk to us about Label for unlimited. | You have used all ${limit} Chappi actions on your plan this period. Everything else keeps working normally, and these reset when your billing period does. Talk to us about Label for unlimited. | `lib/entitlements.ts:518` |
| Ask AI and Next drop | Ask Chappi and Next drop | `lib/home-desktop/layout.ts:36` |
| The box to ask AI, beside the rollout that drops soonest. | The box to ask Chappi, beside the rollout that drops soonest. | `lib/home-desktop/layout.ts:36` |
| AI writes it from a few answers. | Chappi writes it from a few answers. | `lib/next-moves.ts:54` |
| AI could not sort that just now. | Chappi could not sort that just now. | `lib/note-import/client.ts:132` |
| Give me AI recommendations | Give me Chappi's ideas | `lib/onboarding.ts:218` |
| Your ${TYPE_WORD[preview.releaseType]} starts from our single playbook for now. AI tailors it to your answers. | Your ${TYPE_WORD[preview.releaseType]} starts from our single playbook for now. Chappi tailors it to your answers. | `lib/planner-template-preview.ts:139` |
| This is our ${TYPE_WORD[preview.releaseType]} playbook. AI tailors it to your answers. | This is our ${TYPE_WORD[preview.releaseType]} playbook. Chappi tailors it to your answers. | `lib/planner-template-preview.ts:141` |
| Tell AI where the music is. | Tell Chappi where the music is. | `lib/planner-v2/answers.ts:230` |
| Tell AI when it came out. | Tell Chappi when it came out. | `lib/planner-v2/answers.ts:249` |
| Quick plan. AI will tailor it when it’s back. | Quick plan. Chappi will tailor it when it’s back. | `lib/planner-v2/fallback.ts:17` |
| Add at least one word people use, so the AI can find it. | Add at least one word people use, so Chappi can find it. | `lib/playbooks.ts:233` |
| This section changed while AI was drafting. Look again before you accept. | This section changed while Chappi was drafting. Look again before you accept. | `lib/press-kit-draft.ts:294`, `lib/press-kit-draft.ts:300` |
| Draft with AI | Draft with Chappi | `lib/release-brief.ts:68`, `lib/rollout-ideas.ts:156` |
| Rewrite with AI | Rewrite with Chappi | `lib/release-brief.ts:69` |
| AI drafted this | Chappi drafted this | `lib/release-brief.ts:72` |
| AI could not read your notes just now. Try again in a moment. | Chappi could not read your notes just now. Try again in a moment. | `lib/release-planning-actions-server.ts:202` |
| AI could not tailor the rest this time. The plan follows the playbook and your answers. | Chappi could not tailor the rest this time. The plan follows the playbook and your answers. | `lib/release-planning-actions-server.ts:204` |
| AI could not read your notes this time. Your first plan follows the playbook and your selected answers. | Chappi could not read your notes this time. Your first plan follows the playbook and your selected answers. | `lib/release-planning-actions-server.ts:206` |
| AI is not set up to read notes on this environment. The plan follows the playbook and your selected answers. | Chappi is not set up to read notes on this environment. The plan follows the playbook and your selected answers. | `lib/release-planning-actions-server.ts:208` |
| ${count} AI ${count === 1 ? 'credit' : 'credits'} | ${count} Chappi ${count === 1 ? 'credit' : 'credits'} | `lib/release-spend.ts:587` |
| AI is not set up on this environment. | Chappi is not set up on this environment. | `lib/rollout-idea-changes-server.ts:94` |
| AI could not read the plan just now. Try again. | Chappi could not read the plan just now. Try again. | `lib/rollout-idea-changes-server.ts:150` |
| Say it, or type it. AI turns it into your plan. | Say it, or type it. Chappi turns it into your plan. | `lib/rollout-ideas.ts:139` |
| They add ideas. AI turns all of it into your plan. | They add ideas. Chappi turns all of it into your plan. | `lib/rollout-ideas.ts:163` |
| Add activities yourself. AI is here whenever you want it. | Add activities yourself. Chappi is here whenever you want it. | `lib/rollout-ideas.ts:170` |
| Draft with AI instead | Draft with Chappi instead | `lib/rollout-ideas.ts:172` |
| Plan it with AI | Plan it with Chappi | `lib/rollout-offer.ts:90` |
| A few questions, then AI drafts every step. Edit before anything is scheduled. | A few questions, then Chappi drafts every step. Edit before anything is scheduled. | `lib/rollout-offer.ts:92` |
| You add each activity and date. No AI involved. | You add each activity and date. Chappi stays out of it. | `lib/rollout-offer.ts:97` |
| It takes two minutes, and AI writes the plan. | It takes two minutes, and Chappi writes the plan. | `lib/self-serve.ts:468` |
| ${plan} is set up for your team. The quickest way to see what Urganize does is to add the release you're working on now. It takes two minutes, and AI writes the plan. | ${plan} is set up for your team. The quickest way to see what Urganize does is to add the release you're working on now. It takes two minutes, and Chappi writes the plan. | `lib/self-serve.ts:469` |
| AI cannot write for you yet. Write it yourself for now. | Chappi cannot write for you yet. Write it yourself for now. | `lib/urgans-actions/actions/directory-draft-bio.ts:46`, `lib/urgans-actions/actions/release-draft-brief.ts:31` |
| AI could not write that just now. Try again. | Chappi could not write that just now. Try again. | `lib/urgans-actions/actions/directory-draft-bio.ts:158`, `lib/urgans-actions/actions/epk-fill-both.ts:169`, `lib/urgans-actions/actions/press-kit-draft-section.ts:171`, `lib/urgans-actions/actions/release-draft-brief.ts:111`, `lib/urgans-actions/actions/release-draft-brief.ts:122`, `lib/urgans-actions/actions/release-draft-spotify-pitch.ts:148`, `lib/urgans-actions/client.ts:250`, `lib/urgans-actions/client.ts:318`, `lib/urgans-actions/client.ts:370`, `lib/urgans-actions/client.ts:378`, `lib/urgans-actions/client.ts:417`, `lib/urgans-actions/client.ts:429` |
| AI cannot write for you yet. Fill this in yourself for now. | Chappi cannot write for you yet. Fill this in yourself for now. | `lib/urgans-actions/actions/epk-fill-both.ts:44`, `lib/urgans-actions/actions/press-kit-draft-section.ts:49`, `lib/urgans-actions/actions/release-draft-spotify-pitch.ts:48` |
| AI does not write that part of a kit. | Chappi does not write that part of a kit. | `lib/urgans-actions/actions/press-kit-draft-section.ts:107` |
| AI cannot write the brief yet. Write it yourself for now. | Chappi cannot write the brief yet. Write it yourself for now. | `lib/urgans-actions/actions/release-brief-from-ideas.ts:29` |
| AI could not write the brief just now. Try again. | Chappi could not write the brief just now. Try again. | `lib/urgans-actions/actions/release-brief-from-ideas.ts:98`, `lib/urgans-actions/actions/release-brief-from-ideas.ts:109`, `lib/urgans-actions/client.ts:462` |
| Someone wrote the idea while AI was drafting. Theirs is kept. | Someone wrote the idea while Chappi was drafting. Theirs is kept. | `lib/urgans-actions/actions/release-draft-brief.ts:152` |
| AI is busy. Try again in a bit. Nothing was created. | Chappi is busy. Try again in a bit. Nothing was created. | `lib/urgans-actions/client.ts:53` |
| AI is unavailable right now. Nothing was created. | Chappi is unavailable right now. Nothing was created. | `lib/urgans-actions/client.ts:54` |
| Could not reach AI. Try again. Nothing was created. | Could not reach Chappi. Try again. Nothing was created. | `lib/urgans-actions/client.ts:126` |
| The plan was built, but AI could not report on it. Reload to see the activities. | The plan was built, but Chappi could not report on it. Reload to see the activities. | `lib/urgans-actions/client.ts:160` |
| Could not reach AI. Your bio is untouched. Try again. | Could not reach Chappi. Your bio is untouched. Try again. | `lib/urgans-actions/client.ts:385` |
| AI can’t draft this yet. Write it yourself for now. | Chappi can’t draft this yet. Write it yourself for now. | `lib/urgans-actions/client.ts:414` |
| Could not reach AI. Nothing was changed. Try again. | Could not reach Chappi. Nothing was changed. Try again. | `lib/urgans-actions/client.ts:436` |
| Could not reach AI. Your draft is untouched. Try again. | Could not reach Chappi. Your draft is untouched. Try again. | `lib/urgans-actions/client.ts:495` |
| Could not reach AI. | Could not reach Chappi. | `lib/urgans-actions/client.ts:511` |
| AI is busy. Try again in a bit. | Chappi is busy. Try again in a bit. | `lib/urgans-actions/guard.ts:50` |
| AI can ${action.label.toLowerCase()} for you on ${planLabel}. | Chappi can ${action.label.toLowerCase()} for you on ${planLabel}. | `lib/urgans-actions/server.ts:332` |
| ${who} used an AI button | ${who} used a Chappi button | `lib/urgans-activity.ts:239` |
| ${who} told AI | ${who} told Chappi | `lib/urgans-activity.ts:242` |
| AI cannot read the old .doc and .xls files. Save it as .docx or .xlsx and try again. | Chappi cannot read the old .doc and .xls files. Save it as .docx or .xlsx and try again. | `lib/urgans-attachments.ts:96` |
| AI cannot read PowerPoint files yet. Save the slides as a PDF and attach that. | Chappi cannot read PowerPoint files yet. Save the slides as a PDF and attach that. | `lib/urgans-attachments.ts:97` |
| AI can read pictures, PDFs, Word and Excel files, and plain text (text, CSV, JSON, Markdown). | Chappi can read pictures, PDFs, Word and Excel files, and plain text (text, CSV, JSON, Markdown). | `lib/urgans-attachments.ts:120` |
| Your team has used today's 120 voice minutes. You can keep typing to AI. | Your team has used today's 120 voice minutes. You can keep typing to Chappi. | `lib/urgans-voice-realtime.ts:163` |
| AI is speaking | Chappi is speaking | `lib/urgans-voice-realtime.ts:198` |
| What the preview AI reads its read-back from. Call this with whatever of the intake answers are collected so far, right before saying \ | What the preview Chappi reads its read-back from. Call this with whatever of the intake answers are collected so far, right before saying \ | `lib/chappi/tool-families/planner.ts:189` |
| You are the AI in Urganize, the operating system for independent music careers. | You are Chappi, the assistant in Urganize, the operating system for independent music careers. | `lib/playbook-lessons.ts:247`, `lib/release-review.ts:324` |
| You are the AI in Urganize, tailoring a music release rollout plan that was already built from a hand-crafted playbook. You adjust that plan. You never write a new one. | You are Chappi, the assistant in Urganize, tailoring a music release rollout plan that was already built from a hand-crafted playbook. You adjust that plan. You never write a new one. | `lib/release-planning.ts:2465` |
| You are the AI voice of Urganize, the operating system for independent music careers. | You are Chappi, the voice of Urganize, the operating system for independent music careers. | `lib/urgans-voice-realtime-server.ts:141` |
| Hand the user's request to AI, which can read and change their rollouts, activities, notes, shows, press kits and team. Use it for anything beyond small talk: questions about their work and every change. Pass the request in the user's own words, with any names, dates and numbers they said. When AI asked the user to confirm something and they clearly said yes, call it again with confirmed true; if they said no, with cancel true. | Hand the user's request to Chappi, which can read and change their rollouts, activities, notes, shows, press kits and team. Use it for anything beyond small talk: questions about their work and every change. Pass the request in the user's own words, with any names, dates and numbers they said. When Chappi asked the user to confirm something and they clearly said yes, call it again with confirmed true; if they said no, with cancel true. | `lib/urgans-voice-realtime.ts:242` |
| You are the AI in Urganize, replying on WhatsApp for a music team that uses Urganize. Reply in one or two short sentences, plain words, no em dashes, no hype. | You are Chappi, the assistant in Urganize, replying on WhatsApp for a music team that uses Urganize. Reply in one or two short sentences, plain words, no em dashes, no hype. | `lib/whatsapp/server.ts:760` |

## Stays "AI" (the technology, not the assistant)

| Stays | Where |
|---|---|
| Unknown AI choice. | `app/api/workspace/whatsapp/route.ts:87` |
| Unknown AI provider. | `app/api/workspace/whatsapp/route.ts:93` |
| The AI address must be a public https address. | `app/api/workspace/whatsapp/route.ts:100`, `app/api/workspace/whatsapp/test-key/route.ts:26` |
| They now cover distribution, pitching and AI. | `components/app/PolicyUpdateStrip.tsx:42` |
| Your own AI will answer replies. | `components/settings/WhatsappChasingSection.tsx:208` |
| Bring your own AI | `components/settings/WhatsappChasingSection.tsx:380` |
| Use your own key. You pay the AI company directly. | `components/settings/WhatsappChasingSection.tsx:381` |
| AI provider | `components/settings/WhatsappChasingSection.tsx:386` |
| AI address | `components/settings/WhatsappChasingSection.tsx:400` |
| Turn on AI in Urganize? | `lib/ai-consent.ts:54` |
| AI chat, voice, rollout planning and status updates use AI from outside companies. | `lib/ai-consent.ts:56` |
| When you use them, Urganize sends the words you type or say, and details of the rollouts you ask about, to our AI partners. Today that is OpenAI, through a service called RodiumAi. | `lib/ai-consent.ts:58` |
| You can say no. The rest of Urganize works without AI. You can change this any time in Settings. | `lib/ai-consent.ts:61` |
| AI features | `lib/ai-consent.ts:64` |
| AI features are on. They send what you ask about to our AI partners. | `lib/ai-consent.ts:65` |
| AI features are off. Turn them on to use AI chat, voice and rollout planning. | `lib/ai-consent.ts:66` |
| The current AI model is temporarily rate-limited. Please try again shortly. | `lib/ai/provider.ts:359` |
| AI gateway request failed (${status}) | `lib/ai/provider.ts:366` |
| AI request deadline passed before the model was asked | `lib/ai/provider.ts:572`, `lib/ai/provider.ts:767` |
| Unknown AI generation error | `lib/ai/provider.ts:625`, `lib/ai/provider.ts:642`, `lib/ai/provider.ts:809`, `lib/ai/provider.ts:826` |
| ${input.feature} hit insufficient_balance on the AI gateway. Plans fall back to the quick plan until the wallet is topped up. | `lib/ai/wallet-alert-server.ts:62` |
| [chappi] gateway balance exhausted, AI is down until it is topped up: | `lib/chappi/routing.ts:164` |
| [chappi] gateway rejected the API key, AI is down until it is fixed: | `lib/chappi/routing.ts:165` |
| AI reply dropped (${stage}) | `lib/chappi/urgans-telemetry.ts:69` |
| AI in Claude and ChatGPT | `lib/connection-rows.ts:10` |
| AI usage cap | `lib/email/alert-types.ts:73` |
| TOP UP AI WALLET | `lib/email/alert-types.ts:78` |
| This team hit the daily cap on AI actions run inside the product. If this is real usage, raise the cap. If it does not look right, take a look. | `lib/email/alert-types.ts:94` |
| The AI wallet is empty, so AI could not write a plan and gave a quick plan instead. Top up RodiumAi to bring tailored plans back. | `lib/email/alert-types.ts:104` |
| AI wallet empty | `lib/email/kind-labels.ts:55` |
| AI daily cap reached | `lib/email/kind-labels.ts:65` |
| From an AI tool | `lib/email/kind-labels.ts:106` |
| personal AI for music professionals | `lib/positioning.ts:173` |
| billing_events (AI turns) | `lib/usage-metrics-server.ts:156` |
| AI usage log | `lib/usage-metrics-server.ts:218` |
| The AI address is not valid. It must be a public https address. | `lib/whatsapp/byo-ai.ts:64` |
| The AI company answered with an error (${res.status}). | `lib/whatsapp/byo-ai.ts:85` |
| Could not reach the AI company. Try again. | `lib/whatsapp/byo-ai.ts:93` |

## Admin and internal only (not changed)

| Stays | Where |
|---|---|
| Written by AI from the notes here | `app/admin/crm/company/[companyId]/CompanyPageClient.tsx:129` |
| The AI said | `app/admin/playbooks/PlaybooksAdminPageClient.tsx:436` |
| Published. The AI uses it from now on. | `app/admin/playbooks/PlaybooksAdminPageClient.tsx:565` |
| Could not load AI actions. | `app/admin/urgans/UrgansAdminPageClient.tsx:83`, `app/admin/urgans/UrgansAdminPageClient.tsx:94` |
| the AI panel | `app/admin/urgans/UrgansAdminPageClient.tsx:293` |
| AI actions | `app/admin/urgans/page.tsx:5`, `lib/admin-sections.ts:225`, `lib/admin-sections.ts:409` |
| Planned by AI | `components/admin/MetricsView.tsx:29` |
| Playbook plan, no AI changes | `components/admin/MetricsView.tsx:30` |
| Growth this week compares people active this calendar week (Monday to Sunday, Lagos time) with all of last week, so mid-week it shows progress toward the target and it settles on Sunday night. It is the number YC asks for: 5 to 7% a week is good, 10% is exceptional. Our own team's accounts are left out of every number here. A person counts on a day if the app was open on their screen, they did something (an activity, a rollout, AI, a note and so on), they opened the app, or they signed in. Days are Lagos days. The check-in that sees people who only look around started on the day this page went live, so earlier days only count people who did something or opened the app. | `components/admin/MetricsView.tsx:163` |
| Every rollout ever made, test rollouts left out. Going out means a release date in the next 30 days; out means a date in the last 30. Real or test is read from what people did: real means it has a name, a release date and at least one activity somebody worked on; it looks like a test when it was marked as one, or when it is a week old, nobody has worked on it, and it has no name or no date. How plans were made: Planned by AI is a plan AI tailored; Playbook plan is the playbook with no AI changes; Their own plan has only activities people added by hand; No plan yet has no activities, or is still waiting for a plan or a date. | `components/admin/MetricsView.tsx:221` |
| Activities marked done, activities people added by hand rather than from a plan, conversations with AI (one per message sent), and what the AI provider charged us in the last 30 days. | `components/admin/MetricsView.tsx:316` |
| AI messages, 7 days | `components/admin/MetricsView.tsx:326` |
| AI cost, 30 days | `components/admin/MetricsView.tsx:331` |
| AI and releases | `components/admin/UrgansPanel.tsx:57` |
| How much paying teams lean on AI, what it costs us, and the release results it should move. Same 7 days as the North Star. | `components/admin/UrgansPanel.tsx:58` |
| Paying teams using AI in releases | `components/admin/UrgansPanel.tsx:64` |
| Of this week's active paying teams (the North Star teams), the share where someone used AI inside a rollout in the last 7 days: chat, a plan, a press kit, a pitch kit, a Spotify pitch, a status update or a task outcome reply tied to a release. Status updates and outcome replies charge no credits but each one is a real AI call we pay for, so they count. An outcome with no note makes no AI call and does not count. The seed-round target is half, every week. | `components/admin/UrgansPanel.tsx:65` |
| . ${number.format(share.current.usingAnywhere)} used AI at all this week. | `components/admin/UrgansPanel.tsx:79` |
| The AI usage log could not be read. | `components/admin/UrgansPanel.tsx:84` |
| AI credits spent by every team, minus refunds, per 7 days. Grants, monthly allowances and top-ups are not spending. Newest on the right. | `components/admin/UrgansPanel.tsx:91` |
| AI cost per active team | `components/admin/UrgansPanel.tsx:117` |
| What the AI provider billed us in the last 7 days, divided by this week's active teams, paid or not. Read from the AI usage log, or the credit ledger when the log cannot be read. A failed call's cost is unknown and left out, so this is a floor. | `components/admin/UrgansPanel.tsx:118` |
| The AI could not read it just now. Your note is safe in To check, where you can try again. | `components/admin/crm/CrmBox.tsx:49` |
| Written by AI from ${result.answer.usedRefs.length \|\| 'your'} note${result.answer.usedRefs.length === 1 ? '' : 's'} | `components/admin/crm/CrmBox.tsx:461` |
| ran an AI action | `lib/admin-read-server.ts:105` |
| chatted with AI | `lib/admin-read-server.ts:106` |
| used AI | `lib/admin-read-server.ts:114` |
| AI drafts per team: made, applied, cost. | `lib/admin-sections.ts:228` |
| What the AI knows from us: cards, flags and fixes. | `lib/admin-sections.ts:249` |
| AI usage log | `lib/admin-urgans-usage-format.ts:53` |

## Build notes

- `URGANS_TAG` in `lib/team-chat.ts` is the tag people type in team chat. Change it to Chappi and keep reading "@AI" too, so old habits still work.
- Team chat shows the assistant with initials "AI" (`lib/team-chat-server.ts:186`): becomes "C".
- The model's own instructions ("You are the AI in Urganize") change too, so Chappi calls itself Chappi.
- Mobile shell, marketing site and docs were not in this sweep.
