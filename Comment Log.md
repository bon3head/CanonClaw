# **COMMENT LOG**
## Overview: Antonio is an expert in these systems. His workflow is something to be researched

## ** RANDOM POST**

I've completely stopped using Anthropic and OpenAI. Here's why I'm not going back.  
Six months ago I would've called myself a loyal Claude and GPT user. Today my entire workflow runs on Kimi K2.6 and Qwen 3.6. Both open source.  
This wasn't ideological. It was practical.  
❌ I watched Anthropic silently drop the default "effort" setting to medium, making Claude noticeably dumber, then ship a new version and call it progress.  
❌ I watched a 110-person company get banned from API access overnight while still receiving invoices.  
❌ Pro plan users were hitting rate limits after barely using the thing, then waiting hours for it to reset then get Claude Code access just removed.  
❌ A tokenizer update quietly inflated costs by up to 35%.  
And they started banning third-party tools that competed with their own products.  
When the company selling you a tool can change what that tool does without telling you, you don't own anything. You're renting.  
Meanwhile, open source passed them.  
➡️ Kimi K2.6 now sits at \#1 on SWE-Bench Pro (58.6), ahead of GPT-5.4, Gemini 3.1 Pro, and Claude Opus 4.6.  
➡️ It leads open-weight models on Design Arena, matching Opus 4.7.  
➡️ It can coordinate 300 specialized agents across thousands of steps.  
➡️ The plan I'm on costs $39/month. No surprise limits. No bans.  
And if Moonshot changes their pricing tomorrow, I can pull the weights from Hugging Face and run it locally through Ollama or just use Openrouter. Nobody can take my tools away. That's the difference.  
If you're building a business on LLMs, stop tying yourself to one provider. I've restructured everything so I can swap models in minutes. I replaced my claude.md with agents.md. I use harnesses like OpenCode or Pi. Nothing in my stack assumes a specific vendor.  
If your whole workflow breaks because one company changes their terms, you don't have a foundation. You have a dependency.  
Open source is the only version of this future where you actually stay in control.

## **!!KEY ANTONIO REPLY!!*

Nice. The move is to never use any less than every provider available at all times. So, a system is needed. i could not find it, so i built one myself. The level up is superb. For every step of every task, a router model, a tiny one, mine right now is a fine tuned qwen 0.8b. The router is constantly learning from every request. Every step the router chooses the best model. i have nearly 200 LLMs in the inventory, 24 SLMs i have been working on for a while, they are all working as one model via one endpoint. whatever the prompt, runs through 16 dimensions of heuristics first. if complex it may go to a top notch LLM like gemini 3.1 to be decomposed into subtasks. then we can likely run 12 or 20 of those sub tasks in parallel via SLM running on CPU in a cluster of 10 year old macbooks. t was a challenge to build at the beginning, to be fair. however, now the capabilities... like if i am not even home, just strolling on a trail, of course always when afk is when i have the best ideas... now i can (call my server?) call my agent on the phone, have a voice chat. by the time i get home this idea will be shipped. or if it is a crazy idea it might start and run for days on end but it will ship. $0 inference though. \> 4B tokens/mo

## **POST**

The era of subsidized AI tokens is coming to an end. This week, GitHub got rid of all the discounts Copilot subscribers had, leading to up to a 10x price increase. And, if you run out of credits: tough luck. No fallback to a cheaper model, your pipelines just stop.  
Cursor is also getting its ducks in a row: the company just introduced a usage-based billing SDK, which marks a departure from its fixed-priced subscription tiers.  
Anthropic had recently recalibrated its 5x and 20x plans to get you less for your buck, and its latest tokenizer makes you spend more for the same tasks. All within a minor version bump.

## **ANTONIO REPLY**

Whoa. You said there are no drop in replacements. I will not even mention Open AI models here, aside from image gen. but Anthropic models are good, but if you quantify the score with cost and performance as priotized weights... well Qwen 3.6, mimo 2.5, minimax 2.7, deepseek v4, gemini 3.1. Then when you apply a knowledge graph as a map of the code base \+ a swarm of SLMS \+ tiered memory \+ orchestration, router and gates... tbh i have yet to ever pay money for inference in the few years ive been going 7 days a week, at this point running 24/7/365 shipping code when im asleep that produces no downstream errors. to be fair code that leaves my dev env is already deloused and will bounce right off of staging if the gauntlet of qa and devSecOps is not passed through flawlessly, which \[flywheel alert\] even if fail \-\> teaches the agents on the dev squad about that failure, hooks run the learning time, re ship til pass. i still bottleneck the whole thing for codeowners when shipping client work though ;(

## **POST**

*post detailing the end of the "flat-rate era" of AI coding*

## **ANTONIO REPLY**

I’ve never paid. It’s my personal flawless victory. SLM swarms, self learning, orchestrated across a mesh distribution of heterogeneous compute. 4 MacBooks, an old iMac, iPhones, an iPad, VPS on every free tier in existence on one wire VPN exposing only a single port to public web, every machine p2p, every Agent knows every agent. LLM & DLMs by collecting API keys from free tiers have accumulated into a quota of \> 4B tokens / month. Using LLM for heavy reasoning workflows and task decomposition at the onset of a new set of jobs to be done, the big goals can be distributed to a parallel swarm of tiny workers that sum up to all modalities, capabilities.. but faster processing in parallel. Cloud LLMs are escalation tier one and final Judge of “done”. For a solo dev or small team it feels infinite. $0 24/7 100+ autonomous agent systems is just unhinged since 2025\. Last couple weeks the SLM capabilities have been running it up. I’m so curious to see what happens when SLMs fully catch up

## **POST**

*post detailing prompt engineering*

## **ANTONIO REPLY**

JSON has it use cases. Markdown is great. XML is a magic trick for certain applications. A great harness, an amazing loop with quality gates and hooks and stuff, plus memory systems and a semantic router are table stakes for a level 4 vs babysitting models at level 1 just long enough to glimpse MVP as the context rot sets in

## **POST**

*post detailing why someone doesnt use ai*

## **ANTONIO REPLY**

the scraping public domain and then trying to call it proprietary part i sort of get because of the ML Ops, but the data, pre engineered should still be public domain. i think it is. but as far as the process of engineering you described... give it a try. try it out in a very different way though. coding manually is finished, much like being a typist, or mail by horseback happened. i do not write code any longer, i do design system architecture, software, multi agent systems, and lately with this augmentation, I am not a worse critical thinker, rather an enabled architect & engineer. able to try far fetched things and actually build them. stuff that sounds like sci fi at first (to me at least). like legitimately trying to beat the light particles coming from tokyo to nyc, because there is finally enough to study sub linear algos in depth, using video files to store 1M vector embeddings an SLM can run similarity search over in \< 100ms because video \== compression af. the error prone coding agents are solved with a system. Quality gates, hooks to write tests before code, run tests til passing, blind peer review agent to agent on completed work, LLM as a judge... i might overdo it, but to wake up to shipped code

## **POST**

*post detailing pros/cons of OpenClaw*

## **ANTONIO REPLY**

ok but, one model, even if it is kimi 2.6 on the allegretto plan doesn't reach the threshold to satisfy table stakes. security is a SIGNIFICANT REQUIREMENT THAT MUST BE DEEPLY & THOROUGHLY IMPLEMENTED.  
in reality you need basically all of the models. the cloud LLMs. and you need local / edge SLMs.  
lesser known fact: fine tuned SLMs can be tiny \- like under 1GB and for a specific task beat frontier models at Billions or a Trillion params.  
constraint is the substrate of intelligence.  
a mac mini is not a requirement. openclaw is just a harness. a rough hewn one at that. better harnesses have emerged, napkin math id say at least a dozen that are superior in terms of architecture design to openclaw. Openclaw is an architectural spaghetti, when we want ravioli. the self learning capability is missing. the security is improving but still just not comparable to other, better options.  
to get the promise of openclaw, the system needs:

* multi tiered memory (that moves unused data outward to cold storage eventually)  
* semantic router (every cloud LLM \+ a collection of fine tuned SLMs on edge)  
* Intelligent selector model \+ heuristics integrated into semantic router  
* Security is an entire book
