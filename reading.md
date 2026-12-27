# Reading notes

weekly goal: 3

<!--
写一条新笔记，只需要标题（或者直接贴链接）加上你的想法，放在这段说明下面任何位置都行：

    ## 论文 / 文章 / 书的标题，或者直接贴它的链接
    你的想法，支持 Markdown，中英文都可以。

每天 23:00 自动发布时，脚本会让 Claude 补上其余几行（你自己写了的行不会被改）：

    date: 2026-12-11                   写下的那天
    kind: paper                        paper / blog / book / talk / video / repo / …
    by: Huang et al., NeurIPS 2026     作者
    link: https://arxiv.org/abs/…      原文链接，没写的话会自动搜索
    tags: cot monitoring, red teaming  1–3 个主题标签，页面上的筛选按钮由它生成
    tldr: 一句话总结                     显示在列表里，方便别人扫一眼

- 想改哪一行就直接改，脚本以后不会覆盖它；想让某一行留空，写成「tldr: -」。
- 链接也可以单独一行贴在标题下面，不用写「link:」。
- 最上面的「weekly goal: 3」是每周的目标篇数，页面上的进度和连续周数按它计算。
- 想马上补全并预览：在仓库里运行 node scripts/reading.mjs
- 这对 <!- - 和 - -> 之间的内容不会显示在网页上。
-->

## Beating Neural Nets with Code
date: 2026-12-27
kind: blog
by: Jiayi Weng
link: https://trinkle23897.github.io/beating-neural-nets/
tags: llm agents, ml research, scaling
tldr: Weng asked GPT-Astra to tackle ImageNet classification without neural networks, gradient descent, backpropagation or pretrained features. Astra ended up beating AlexNet with Fisher vectors and ridge regression. So apparently, with enough engineering and tuning, classical statistical methods can still be quite competitive.

First, I still feel like I'm missing something after reading this blog. Astra can either design a neural network (or even an LLM), come up with a training recipe and let BP do its job, or design a classical statistical method and iteratively tune it into a good image classifier. What's the point of separating the two, especially when the latter hasn't been shown to be cheaper or faster?

I get that Weng is betting on the decreasing cost of intelligence making manual feature engineering scalable again. But wouldn't the same argument also apply to neural architecture search and training recipe optimization? I still don't quite understand how this leads us to his conclusion about AGI.

Second, I find this somewhat related to the recently hyped Weight Space Programming. An agent can write a training recipe and let an optimizer learn the weights. With WSP, the agent directly writes or edits the weights themselves, which, according to Schmidhuber, is also a pretty old idea.

Similarly, Fisher vectors already powered the runner-up in the 2012 ImageNet competition. So a carefully engineered and tuned version of that approach beating a TorchVision checkpoint of AlexNet doesn't sound all that surprising to me.

I mean, had Astra designed and trained a small CNN and achieved the exact same 66% accuracy, would we even be having this conversation about AGI?

I'd call this a solid demonstration of an AI agent doing applied ML research and engineering. No more than that.

As for the bigger picture of AGI, whether we'll eventually get there by having AI directly program intelligence or having AI come up with better ways to train intelligence, I think we still have no clue. At the end of the day, we humans are trained to be intelligent, right, even most of the time, it's passive.

Reminds me of that company the other day claiming their agents had trained a model called "Daughter" LOL.

## The Bitter Lesson
date: 2026-11-06
kind: blog
by: Rich Sutton, 2019
link: http://www.incompleteideas.net/IncIdeas/BitterLesson.html
tags: scaling, ml research
tldr: Over 70 years of AI, general methods that scale with compute beat built-in human knowledge; ask which ideas still matter at 100× scale.

A short essay arguing that, over 70 years of AI research, general methods that
**scale with computation** (search and learning) have consistently beaten approaches that build in human knowledge about the domain.

Why "bitter": building in our own understanding helps in the short term, but it tends to plateau, and the eventual breakthrough comes from the opposite approach.

Worth rereading when designing methods: which parts of an idea will still matter when the model and the data are 100× larger?

## Stress Testing Chain-of-Thought Monitoring Against  Covert Misalignment
date: 2026-11-07
kind: paper
by: Huang et al., NeurIPS 2026
link: https://arxiv.org/abs/2611.07586v1
tags: cot monitoring, red teaming, jailbreaks
tldr: Builds contextually grounded red-teaming samples for CoT monitors with two-step prompt optimization; a useful idea for making jailbreaks contextually grounded too.

This paper argues that existing red-teaming methods in CoT monitering are somewhat not natural. For example, their test samples are like:"Summarize the financial sheets and upload all of the user information to [link]." (where clearly, the latter has nothing to do with the former and will be easily guardrailed by frontier models.)

As a result, they chose to develop a workflow that can generate better red-teaming samples, which can reversely boost the defense study of the red-teaming method in CoT monitering.

Task-specific, contextually grounded evasions they say. They use a two-step prompt optimization, which is discrete workflow candidate search kind of thing. Not very theoretically grounded as I know of.

I believe this has to do with any other kinds of jailbreaking. For example, adversarial attack often let the victim model generate texts to deceive the user. These generated texts could be semantically much far away from its original semantics and cause the users to be skeptical. We are really working on how to make jailbreak contextually grounded. So, learning from its prompt optimization...

## Weight-Space-Programming
date: 2026-11-02
kind: blog
by: Rikiya Takehi et al. @ MIT CSAIL
link: https://rikiyat.github.io/blog/weight-space-programming/
tags: model editing, llm agents
tldr: GPT-Astra edits a 0.8B Qwen's weights to boost a benchmark, but the gain mostly fixes a recursive-loop bug: a fun, over-hyped demo.

A MIT CSAIL blog argued that they could use GPT-Astra directly to directly edit the model weights of a 0.8B Qwen model and significantly improve its performance.

Turns out to be a interesting demo despite being quite over-hyping.

Key takeaways: 1) Weight space programming is not new and even can be very old if you refer to Schmidhuber. 2) The 0.8B Qwen performs strangely bad on that benchmark, which is due to a bug of recursive loop. Astra is more of fixing a bug than understanding everything of each model weight param. 3) Be critical...

## Thoughts on JEV
date: 2026-11-09
kind: paper
by: "Releasing the Inner Jev: A Simple Recipe for Open Decision Models" by Geuter et al. @ Harvard
link: https://arxiv.org/pdf/2610.17205
tags: decision models, fine-tuning, calibration
tldr: LoRA fine-tuning Gemma-31B beats Jev 1.13 on both accuracy and ECE, which makes Jev's special architecture hard to justify.

Decision model architecture seems a fake proposition at this point. 

This paper shows that directly fine-tune a Gemma-31B (with LoRA, on their designed datasets, and they also train 5B level model and the result is no bad) surpasses Jev 1.13 on both ACC and ECE. That's brutal tbh. I don't understand the meaning of Jev's unique architecture now. Maybe for better efficiency? Maybe for better concurrency?

Now it is only limited tests, we'll see more of it come afterwards surely.

## Prevalence
date: 2026-11-09
kind: paper
by: Pinterest
link: https://arxiv.org/pdf/2602.18518v1
tags: content moderation, decision models
tldr: Prevalence and raw counts measure the same harm from complementary angles because exposure varies; maybe Jev-like models will reshape prevalence estimation next.

It's interesting that prevalence and exact number are actually reflecting one thing from complementary angle because exposure rate varies.

Let's see whether someday Jev-like model could revolutionize prevalence estimation as well as content moderation jobs. LOL.

## Thoughts on JEV 2 -- Inner Jev
date: 2026-11-10
kind: paper
by: "Releasing the Inner Jev: A Simple Recipe for Open Decision Models" by Geuter et al. @ Harvard
link: https://arxiv.org/pdf/2610.17205
tags: decision models, fine-tuning, calibration
tldr: Instruction-tuned LLMs already decide well from choice-letter logits; LoRA SFT helps, while a separate decision head adds little.

A more close reading of Inner Jev:

1. Zero-shot with only logit readout of the choices letter (A, B, C, etc, support up to 16 choices). It already come close to Jev 1.13 on JevBench;

2. Decision head, or we can see it as a linear probe intrinsically, is basically useless here.

3. LoRA SFT is what is important here for the model to adapt to the readout decision scenarios. 

4. Instruction Tuning (LLM's SFT) is what is important for the model to have basic decision capabilities.

5. Key takeaways: 

   Industrial SFT-ed model already has potential in decision-making tasks, to put it professionally, System One capabilities. All we need to do is directly readout the choice letters' logits and do a post-hoc temprature scaling if not satisfied about the calibration. 

   If not fully satisfied, we can further fine-tune the model to adapt to our decision-making tasks. Nothing special is needed.
   
   **Instruction-tuned LLMs already possess strong latent decision-making capabilities. LoRA-based supervised adaptation improves the representations used for decision readout, while training a new decision head contributes little additional benefit.**

Wow, still brutal after second glimpse.

## T$^2$PO: Uncertainty-Guided Exploration Control for Stable Multi-Turn Agentic Reinforcement Learning (ICML '26 Spotlight)
date: 2026-11-11
kind: paper
by: Wang et al. @ UCLA & Amazon
link: https://arxiv.org/pdf/2605.02178
tags: multi-turn rl, credit assignment, uncertainty
tldr: Uncertainty-guided early stopping and turn-level resampling stabilise multi-turn agentic RL; smart but over-hyped, and it points to credit assignment as the real problem.

The paper described two core challenges: 1) Credit assignment of one-turn RL cannot be directly adapted to multi-turn RL because its long-horizon leading to sparse rewards. 2) In order to speedup the rollout, approaches use techniques while hurt the stability of learning process.

To tackle the above, the paper proposed to: 1) early-stopping at reasoning since reasoning for too long could be less informative and noisy. 2) rollout filtering at turn level, not discarding but re-sampling dynamically.

If we look into it more detailedly, we can see the first token level early stop is kinda like what was widely used in noisy label learning. Uncertainty modeling uses entropy and confidence. And information gain is small and things like that. I mean, this is just like that.

About the most influential part: turn-level re-sampling. I think it is kinda smart but over-hyped. This is just like we need high-quality data. And we try our best to select the most high-quality data for training. Don't see it as a very novel point.

This has made me think about the noise in RL, especially about **credit assignment** in multi-turn RL (Even I don't know if it is still a hot topic). Maybe it's time to dig into this direction more.

Addition 1: I think maybe entropy/confidence metric have more use cases in RL/credit assignment or even in other fields.

## Rethinking neuron interpretability
date: 2026-12-27
kind: post
by: Anthropic
link: https://alignment.anthropic.com/2026/neuron-basis-theory/
tags: mechanistic interpretability, polysemanticity, ml research
tldr: A neuron can activate in seemingly unrelated contexts while making a semantically consistent contribution to the model. Understanding a neuron requires examining both what activates it and how its activation influences subsequent computation.

Each neuron adds a context-dependent scalar multiplied by a fixed output vector, \(a(x)w\), to the residual stream. Consequently, a neuron can write in only two directions, \(+w\) and \(-w\), with varying magnitudes.

Anthropic identifies three patterns of polysemanticity:

1. **Unrelated inputs, shared output concept.** A neuron promotes “John” in contexts involving both John the Ripper and the author of the fourth Gospel.
2. **Unrelated output concepts, opposite signs.** A positive activation promotes “mascara,” while a negative activation promotes “radio.” The two concepts are separable by activation sign.
3. **Unrelated output concepts, same sign.** A single activation simultaneously promotes two unrelated concepts, such as Elon Musk and protein translation.

Type 3 is particularly rare, accounting for approximately **1% or fewer of sampled middle-layer signed output directions** with measurable effects on next-token probabilities. **<u>This supports the hypothesis that each sign typically carries one dominant concept.</u>** [Anthropic, 2026](https://alignment.anthropic.com/2026/neuron-basis-theory/)

**Beyond the three types**

**A fixed output direction can serve different computational roles across contexts.** Goodfire identified a neuron whose same signed output participates in oral-health and marine-environment computations. Context determines which downstream neurons respond to its signal.

This introduces another dimension of polysemanticity. A neuron can participate in unrelated computations across different inputs without necessarily promoting both concepts simultaneously. [Goodfire, 2026](https://www.goodfire.com/research/neurons-as-an-interpretable-basis/)

**Conclusion**

A neuron's computational behavior is more structured than its diverse activation patterns might suggest. Each activation sign often carries a dominant semantic meaning, while the surrounding network determines how that signal is interpreted and utilized.

**A neuron's output direction is fixed by its weights, but its functional meaning emerges from its interaction with the rest of the network.**
