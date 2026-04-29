// ragKnowledge.ts - Curated clinical knowledge base for ClinComm RAG system.
// Organised by specialty for scenario-aware retrieval.
// Psychiatric chunks draw on DSM-5 diagnostic criteria + standard psychiatric
// education references; emergency chunks focus on communication frameworks
// (SPIKES, verbal de-escalation, dual-track, SBAR) rather than clinical dosing
// specifics, keeping them safe to ship before full clinical review.

export interface KnowledgeChunk {
  id: string;
  specialty?: string;    // 'psychiatry' (default) | 'emergency' | ...
  category: string;
  tags: string[];
  technique?: string;
  title: string;
  content: string;
  sourceKind?: "institution" | "built_in";
  sourceId?: string;
  sourceTitle?: string;
  sourceType?: string;
  authors?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  url?: string;
  version?: number;
}

// ---------------------------------------------------------------------------
// DSM-5 Diagnostic Criteria Summaries
// ---------------------------------------------------------------------------

const diagnosticChunks: KnowledgeChunk[] = [
  {
    id: "dsm5-depression-mdd",
    category: "depression",
    tags: ["dsm5", "diagnosis", "mood", "major-depressive-disorder"],
    title: "Major Depressive Disorder (MDD) - DSM-5 Criteria",
    content:
      "Major Depressive Disorder requires the presence of five or more symptoms during the same two-week period, representing a change from previous functioning. At least one symptom must be either depressed mood or loss of interest or pleasure (anhedonia). " +
      "The nine criterion symptoms are: (1) depressed mood most of the day, nearly every day, as indicated by subjective report or observation; (2) markedly diminished interest or pleasure in all or almost all activities; (3) significant weight loss or gain, or decrease or increase in appetite; " +
      "(4) insomnia or hypersomnia nearly every day; (5) psychomotor agitation or retardation observable by others; (6) fatigue or loss of energy; (7) feelings of worthlessness or excessive or inappropriate guilt; (8) diminished ability to think or concentrate, or indecisiveness; " +
      "(9) recurrent thoughts of death, suicidal ideation, or a suicide attempt. The symptoms must cause clinically significant distress or impairment in social, occupational, or other important areas of functioning. " +
      "The episode is not attributable to the physiological effects of a substance or another medical condition. There has never been a manic or hypomanic episode. Severity is specified as mild (few symptoms beyond minimum, minor functional impairment), moderate, or severe (most symptoms present, serious functional impairment). " +
      "Specifiers include with anxious distress, mixed features, melancholic features, atypical features, psychotic features, catatonia, peripartum onset, and seasonal pattern.",
  },
  {
    id: "dsm5-anxiety-panic",
    category: "anxiety",
    tags: ["dsm5", "diagnosis", "anxiety", "panic-disorder"],
    title: "Panic Disorder - DSM-5 Criteria",
    content:
      "Panic Disorder is characterized by recurrent unexpected panic attacks. A panic attack is an abrupt surge of intense fear or discomfort that reaches a peak within minutes, during which four or more of the following symptoms occur: " +
      "(1) palpitations, pounding heart, or accelerated heart rate; (2) sweating; (3) trembling or shaking; (4) sensations of shortness of breath or smothering; (5) feelings of choking; (6) chest pain or discomfort; (7) nausea or abdominal distress; " +
      "(8) feeling dizzy, unsteady, lightheaded, or faint; (9) chills or heat sensations; (10) paresthesias (numbness or tingling); (11) derealization or depersonalization; (12) fear of losing control or going crazy; (13) fear of dying. " +
      "At least one attack must be followed by one month or more of either persistent concern or worry about additional attacks or their consequences, or a significant maladaptive change in behavior related to the attacks, such as avoidance of exercise or unfamiliar situations. " +
      "The disturbance is not attributable to the physiological effects of a substance or another medical condition. The disturbance is not better explained by another mental disorder such as Social Anxiety Disorder, Specific Phobia, OCD, PTSD, or Separation Anxiety Disorder. " +
      "Panic attacks can occur in the context of other disorders as a specifier, but Panic Disorder requires unexpected attacks specifically. Comorbidity with agoraphobia is common and should be diagnosed separately when criteria are met.",
  },
  {
    id: "dsm5-psychosis-schizophrenia",
    category: "psychosis",
    tags: ["dsm5", "diagnosis", "psychosis", "schizophrenia", "first-episode"],
    title: "Schizophrenia / First-Episode Psychosis - DSM-5 Criteria",
    content:
      "Schizophrenia requires two or more of the following symptoms, each present for a significant portion of time during a one-month period (or less if successfully treated), with at least one being symptom (1), (2), or (3): " +
      "(1) delusions; (2) hallucinations; (3) disorganized speech (e.g., frequent derailment or incoherence); (4) grossly disorganized or catatonic behavior; (5) negative symptoms such as diminished emotional expression or avolition. " +
      "Level of functioning in one or more major areas (work, interpersonal relations, self-care) must be markedly below the level achieved prior to onset. Continuous signs of the disturbance must persist for at least six months, including at least one month of active-phase symptoms. " +
      "Schizoaffective disorder, depressive or bipolar disorder with psychotic features must be ruled out. The disturbance is not attributable to substances or another medical condition. If there is a history of autism spectrum disorder or a childhood communication disorder, the additional diagnosis requires prominent delusions or hallucinations for at least one month. " +
      "First-episode psychosis is a critical clinical presentation that may ultimately meet criteria for schizophrenia, schizoaffective disorder, brief psychotic disorder, or schizophreniform disorder. Early intervention in first-episode psychosis is associated with better long-term outcomes. " +
      "Coordinated specialty care models emphasizing low-dose antipsychotics, psychotherapy, family education, supported employment, and case management are recommended as the standard of care for first-episode presentations.",
  },
  {
    id: "dsm5-substance-alcohol",
    category: "substance",
    tags: ["dsm5", "diagnosis", "substance-use", "alcohol"],
    title: "Alcohol Use Disorder - DSM-5 Criteria",
    content:
      "Alcohol Use Disorder is defined as a problematic pattern of alcohol use leading to clinically significant impairment or distress, manifested by at least two of the following within a 12-month period: " +
      "(1) alcohol taken in larger amounts or over a longer period than intended; (2) persistent desire or unsuccessful efforts to cut down or control use; (3) great deal of time spent obtaining, using, or recovering from alcohol; " +
      "(4) craving or strong desire to use alcohol; (5) recurrent use resulting in failure to fulfill major role obligations at work, school, or home; (6) continued use despite persistent or recurrent social or interpersonal problems caused or exacerbated by alcohol; " +
      "(7) important social, occupational, or recreational activities given up or reduced because of use; (8) recurrent use in situations in which it is physically hazardous; (9) continued use despite knowledge of a persistent or recurrent physical or psychological problem likely caused or exacerbated by alcohol; " +
      "(10) tolerance, defined by a need for markedly increased amounts or diminished effect with continued use of the same amount; (11) withdrawal, manifested by the characteristic withdrawal syndrome or alcohol taken to relieve or avoid withdrawal symptoms. " +
      "Severity is specified based on symptom count: mild (2-3 symptoms), moderate (4-5 symptoms), or severe (6 or more symptoms). Clinicians should assess for medical complications including hepatic disease, pancreatitis, neuropathy, and Wernicke-Korsakoff syndrome. " +
      "The CAGE questionnaire and AUDIT screening tool are commonly used in clinical settings for initial screening.",
  },
  {
    id: "dsm5-bipolar-manic",
    category: "bipolar",
    tags: ["dsm5", "diagnosis", "mood", "bipolar", "mania"],
    title: "Bipolar I Disorder - Manic Episode - DSM-5 Criteria",
    content:
      "A manic episode is defined as a distinct period of abnormally and persistently elevated, expansive, or irritable mood and abnormally and persistently increased goal-directed activity or energy, lasting at least one week and present most of the day, nearly every day (or any duration if hospitalization is necessary). " +
      "During the period of mood disturbance and increased energy or activity, three or more of the following symptoms are present to a significant degree (four if mood is only irritable): " +
      "(1) inflated self-esteem or grandiosity; (2) decreased need for sleep (e.g., feels rested after only three hours); (3) more talkative than usual or pressure to keep talking; (4) flight of ideas or subjective experience that thoughts are racing; " +
      "(5) distractibility as reported or observed; (6) increase in goal-directed activity (socially, at work or school, or sexually) or psychomotor agitation; (7) excessive involvement in activities that have a high potential for painful consequences, such as unrestrained buying sprees, sexual indiscretions, or foolish business investments. " +
      "The mood disturbance must be sufficiently severe to cause marked impairment in social or occupational functioning, necessitate hospitalization to prevent harm, or include psychotic features. The episode is not attributable to the physiological effects of a substance or another medical condition. " +
      "Bipolar I Disorder requires at least one lifetime manic episode. Depressive episodes are common but not required for diagnosis. Key differential diagnoses include substance-induced mood disorder, ADHD, and personality disorders. Mood charting and collateral history from family members are essential for accurate diagnosis.",
  },
  {
    id: "dsm5-trauma-ptsd",
    category: "trauma",
    tags: ["dsm5", "diagnosis", "trauma", "ptsd"],
    title: "Post-Traumatic Stress Disorder (PTSD) - DSM-5 Criteria",
    content:
      "PTSD requires exposure to actual or threatened death, serious injury, or sexual violence in one or more of the following ways: directly experiencing, witnessing in person, learning that it occurred to a close family member or friend, or experiencing repeated or extreme exposure to aversive details of traumatic events. " +
      "Criterion B (Intrusion): one or more intrusion symptoms associated with the traumatic event, including recurrent involuntary distressing memories, distressing dreams, dissociative reactions (flashbacks), intense psychological distress at exposure to cues, and marked physiological reactions to reminders. " +
      "Criterion C (Avoidance): persistent avoidance of stimuli associated with the traumatic event, including avoidance of distressing memories, thoughts, or feelings, and avoidance of external reminders such as people, places, conversations, activities, objects, or situations. " +
      "Criterion D (Negative Alterations in Cognitions and Mood): two or more symptoms including inability to remember important aspects of the event, persistent exaggerated negative beliefs, distorted cognitions about cause or consequences leading to self-blame, persistent negative emotional state, diminished interest in activities, feelings of detachment, and persistent inability to experience positive emotions. " +
      "Criterion E (Arousal and Reactivity): two or more symptoms including irritable behavior and angry outbursts, reckless or self-destructive behavior, hypervigilance, exaggerated startle response, concentration problems, and sleep disturbance. " +
      "Duration must exceed one month, the disturbance must cause significant distress or functional impairment, and it must not be attributable to a substance or medical condition. Specifiers include with dissociative symptoms (depersonalization or derealization) and with delayed expression.",
  },
  {
    id: "dsm5-eating-anorexia",
    category: "eating",
    tags: ["dsm5", "diagnosis", "eating-disorder", "anorexia-nervosa"],
    title: "Anorexia Nervosa - DSM-5 Criteria",
    content:
      "Anorexia Nervosa is characterized by three core diagnostic criteria: (A) restriction of energy intake relative to requirements, leading to a significantly low body weight in the context of the individual's age, sex, developmental trajectory, and physical health; " +
      "(B) intense fear of gaining weight or of becoming fat, or persistent behavior that interferes with weight gain, even though at a significantly low weight; and (C) disturbance in the way one's body weight or shape is experienced, undue influence of body weight or shape on self-evaluation, or persistent lack of recognition of the seriousness of the current low body weight. " +
      "The DSM-5 removed the amenorrhea criterion that was present in DSM-IV, recognizing that this criterion was not applicable to males, premenarchal females, or females taking oral contraceptives. " +
      "Two subtypes are specified: Restricting type, in which weight loss is accomplished primarily through dieting, fasting, or excessive exercise, without recurrent binge eating or purging behavior during the last three months; and Binge-eating/purging type, in which there have been recurrent episodes of binge eating or purging during the last three months. " +
      "Severity is based on BMI: mild (BMI >= 17), moderate (BMI 16-16.99), severe (BMI 15-15.99), and extreme (BMI < 15). Medical complications include bradycardia, hypotension, hypothermia, lanugo, electrolyte imbalances (particularly hypokalemia), osteoporosis, and cardiac arrhythmias. " +
      "Anorexia Nervosa has the highest mortality rate of any psychiatric disorder. Assessment must include vital signs, BMI, and laboratory studies including electrolytes, CBC, metabolic panel, and thyroid function tests.",
  },
  {
    id: "dsm5-personality-bpd",
    category: "personality",
    tags: ["dsm5", "diagnosis", "personality-disorder", "borderline"],
    title: "Borderline Personality Disorder (BPD) - DSM-5 Criteria",
    content:
      "Borderline Personality Disorder is a pervasive pattern of instability of interpersonal relationships, self-image, and affects, along with marked impulsivity, beginning by early adulthood and present in a variety of contexts, as indicated by five or more of the following: " +
      "(1) frantic efforts to avoid real or imagined abandonment (not including suicidal or self-mutilating behavior in criterion 5); (2) a pattern of unstable and intense interpersonal relationships characterized by alternating between extremes of idealization and devaluation; " +
      "(3) identity disturbance with markedly and persistently unstable self-image or sense of self; (4) impulsivity in at least two areas that are potentially self-damaging, such as spending, sex, substance abuse, reckless driving, or binge eating; " +
      "(5) recurrent suicidal behavior, gestures, threats, or self-mutilating behavior; (6) affective instability due to marked reactivity of mood, such as intense episodic dysphoria, irritability, or anxiety usually lasting a few hours and rarely more than a few days; " +
      "(7) chronic feelings of emptiness; (8) inappropriate, intense anger or difficulty controlling anger; (9) transient, stress-related paranoid ideation or severe dissociative symptoms. " +
      "BPD is associated with high rates of comorbid mood disorders, substance use disorders, eating disorders, and other personality disorders. Dialectical Behavior Therapy (DBT) is the most well-studied treatment and addresses emotional dysregulation, interpersonal effectiveness, distress tolerance, and mindfulness. " +
      "Clinicians should be aware that countertransference reactions are common when working with patients with BPD and should seek supervision and maintain clear professional boundaries.",
  },
  {
    id: "dsm5-crisis-suicidal",
    category: "crisis",
    tags: ["dsm5", "assessment", "crisis", "suicidal-ideation", "safety"],
    title: "Suicidal Ideation Assessment - Clinical Framework",
    content:
      "Suicidal ideation assessment is a core psychiatric competency requiring systematic evaluation of risk and protective factors. The assessment should determine the presence, frequency, intensity, duration, and nature of suicidal thoughts. " +
      "Key elements include: ideation (passive wishes for death versus active suicidal thoughts), intent (degree of determination to act), plan (specificity, lethality, availability of means, and timeline), and preparatory behaviors (giving away possessions, writing notes, acquiring means, practicing the method). " +
      "Major risk factors include prior suicide attempts (the strongest predictor), family history of suicide, access to lethal means (particularly firearms), current substance intoxication, recent discharge from psychiatric hospitalization, social isolation, chronic pain or terminal illness, and recent psychosocial stressors such as relationship loss, financial crisis, or legal problems. " +
      "Protective factors include reasons for living, social connectedness, active engagement in treatment, religious or cultural beliefs against suicide, responsibility for children or dependents, and problem-solving skills. " +
      "The Columbia Suicide Severity Rating Scale (C-SSRS) is a validated, standardized tool that classifies ideation into five levels: wish to be dead, nonspecific active suicidal thoughts, active suicidal ideation with any methods without intent, active suicidal ideation with some intent without a specific plan, and active suicidal ideation with a specific plan and intent. " +
      "Every assessment should result in a documented risk stratification (low, moderate, or high) and a corresponding safety plan. Means restriction counseling is an evidence-based intervention that should be discussed with all at-risk patients and their families.",
  },
  {
    id: "dsm5-perinatal-ppd",
    category: "perinatal",
    tags: ["dsm5", "diagnosis", "perinatal", "postpartum-depression"],
    title: "Postpartum Depression / Peripartum Onset MDD - DSM-5 Criteria",
    content:
      "The DSM-5 uses the specifier 'with peripartum onset' for Major Depressive Disorder when onset of mood symptoms occurs during pregnancy or within four weeks following delivery, although clinically the peripartum period is often extended to the first year postpartum. " +
      "Postpartum depression must be distinguished from the 'baby blues,' which affects up to 80% of new mothers and involves mild mood lability, tearfulness, and irritability that resolves within two weeks of delivery without treatment. Postpartum depression affects approximately 10-15% of women and presents with the full criteria for a major depressive episode. " +
      "Symptoms may include severe anxiety and panic attacks, difficulty bonding with the infant, withdrawal from family and friends, loss of appetite or overeating, insomnia unrelated to infant care needs, intense irritability and anger, feelings of worthlessness or inadequacy as a mother, diminished ability to think clearly or make decisions, and thoughts of harming oneself or the baby. " +
      "Screening tools such as the Edinburgh Postnatal Depression Scale (EPDS) are recommended for routine use in obstetric and pediatric settings. An EPDS score of 10 or above warrants further clinical assessment. " +
      "Risk factors include history of depression or bipolar disorder, depression during pregnancy, inadequate social support, stressful life events, history of premenstrual dysphoric disorder, and complications during pregnancy or delivery. " +
      "Postpartum psychosis is a psychiatric emergency occurring in approximately 1-2 per 1,000 deliveries, characterized by rapid onset of delusions, hallucinations, confusion, and disorganized behavior, often within the first two weeks postpartum. It is most commonly associated with bipolar disorder and requires immediate hospitalization.",
  },
  {
    id: "dsm5-geriatric-neurocognitive",
    category: "geriatric",
    tags: ["dsm5", "diagnosis", "geriatric", "neurocognitive", "dementia"],
    title: "Major Neurocognitive Disorder (Dementia) - DSM-5 Criteria",
    content:
      "Major Neurocognitive Disorder (replacing the term 'dementia' in DSM-5 terminology, though 'dementia' remains acceptable for subtypes where it is standard) requires evidence of significant cognitive decline from a previous level of performance in one or more cognitive domains: " +
      "complex attention, executive function, learning and memory, language, perceptual-motor function, or social cognition. This evidence is based on concern by the individual, a knowledgeable informant, or the clinician that there has been significant decline, and substantial impairment in cognitive performance documented by standardized neuropsychological testing or another quantified clinical assessment. " +
      "The cognitive deficits must interfere with independence in everyday activities, meaning that at minimum the person requires assistance with complex instrumental activities of daily living such as paying bills or managing medications. The deficits do not occur exclusively in the context of a delirium and are not better explained by another mental disorder. " +
      "The DSM-5 specifies etiological subtypes: Alzheimer's disease (most common, accounting for 60-80% of cases), vascular disease, Lewy body disease, frontotemporal degeneration, traumatic brain injury, substance/medication use, HIV infection, prion disease, Parkinson's disease, and Huntington's disease. " +
      "Clinical assessment should include cognitive screening (e.g., Montreal Cognitive Assessment or Mini-Mental State Examination), neuroimaging, laboratory workup to exclude reversible causes (thyroid dysfunction, vitamin B12 deficiency, syphilis, HIV), assessment of functional capacity, and evaluation for behavioral and psychological symptoms of dementia including agitation, psychosis, depression, apathy, and sleep disturbance.",
  },
  {
    id: "dsm5-behavioral-gaming",
    category: "behavioral",
    tags: ["dsm5", "diagnosis", "behavioral-addiction", "gaming-disorder"],
    title: "Gaming Disorder / Internet Gaming Disorder - Diagnostic Criteria",
    content:
      "Internet Gaming Disorder is included in DSM-5 Section III (Conditions for Further Study) as a condition warranting further research. The WHO's ICD-11 formally recognized Gaming Disorder as a diagnosis in 2019. " +
      "The DSM-5 proposed criteria require persistent and recurrent use of the internet to engage in games, often with other players, leading to clinically significant impairment or distress as indicated by five or more of the following in a 12-month period: " +
      "(1) preoccupation with internet games (thinking about previous gaming activity or anticipating the next session); (2) withdrawal symptoms when gaming is taken away (typically irritability, anxiety, or sadness, but no physical signs of pharmacological withdrawal); " +
      "(3) tolerance, manifested as the need to spend increasing amounts of time engaged in games; (4) unsuccessful attempts to control participation in internet games; (5) loss of interest in previous hobbies and entertainment as a result of gaming; " +
      "(6) continued excessive use despite knowledge of psychosocial problems; (7) deception of family members, therapists, or others regarding the amount of gaming; (8) use of internet games to escape or relieve negative moods (e.g., feelings of helplessness, guilt, anxiety); " +
      "(9) jeopardizing or losing a significant relationship, job, or educational or career opportunity because of participation in internet games. " +
      "The ICD-11 criteria for Gaming Disorder are more concise, requiring impaired control over gaming, increasing priority given to gaming over other life interests and daily activities, and continuation or escalation despite negative consequences, with a pattern of sufficient severity to result in significant impairment in personal, family, social, educational, or occupational functioning, normally evident over at least 12 months. " +
      "Assessment should explore comorbid conditions including depression, ADHD, social anxiety, and sleep disorders.",
  },
];

// ---------------------------------------------------------------------------
// Communication Techniques
// ---------------------------------------------------------------------------

const techniqueChunks: KnowledgeChunk[] = [
  {
    id: "technique-active-listening",
    category: "depression",
    tags: ["communication", "technique", "rapport", "all-categories"],
    technique: "Active Listening",
    title: "Active Listening Technique",
    content:
      "Active listening is a foundational communication skill in psychiatric interviewing that involves fully concentrating on, understanding, responding to, and remembering what the patient says. It requires the clinician to go beyond passively hearing words and to engage with the patient's complete message, including emotional undertones and nonverbal cues. " +
      "Key components include: maintaining appropriate eye contact without staring; adopting an open, engaged body posture (leaning slightly forward, uncrossed arms); using minimal encouragers such as 'mm-hmm,' 'I see,' 'go on,' and nodding; allowing comfortable silences that give the patient space to reflect and elaborate; and avoiding premature interruptions or premature problem-solving. " +
      "Paraphrasing is central to active listening: the clinician restates the patient's message in their own words to confirm understanding, for example, 'It sounds like you've been feeling overwhelmed since you lost your job.' Summarizing at intervals demonstrates that the clinician is tracking the conversation and helps organize the patient's narrative. " +
      "Active listening also involves attending to incongruence between verbal and nonverbal communication. A patient who says 'I'm fine' while appearing tearful with slumped posture may benefit from gentle exploration of this discrepancy. " +
      "In psychiatric settings, active listening builds trust and therapeutic alliance, which research consistently shows is one of the strongest predictors of treatment engagement and positive outcomes across diagnoses. It conveys respect, validates the patient's experience, and helps the clinician gather more accurate and complete clinical information.",
  },
  {
    id: "technique-open-ended-questions",
    category: "anxiety",
    tags: ["communication", "technique", "interviewing", "all-categories"],
    technique: "Open-ended Questions",
    title: "Open-ended Questions Technique",
    content:
      "Open-ended questions are questions that cannot be answered with a simple 'yes' or 'no' and instead invite the patient to share their thoughts, feelings, and experiences in their own words. They are essential in psychiatric interviewing because they allow the clinician to understand the patient's subjective experience, reveal diagnostic information that closed questions might miss, and give the patient a sense of agency in the clinical encounter. " +
      "Examples include: 'Tell me about what's been going on for you lately,' 'What brings you in today?,' 'How has your mood been affecting your daily life?,' 'What does a typical day look like for you right now?,' and 'Can you describe what happens when you feel anxious?' " +
      "Open-ended questions are particularly valuable at the beginning of an interview to establish the patient's chief complaint and history of present illness without leading the narrative. They allow the clinician to hear the patient's priorities and language, which provides insight into their cognitive style, level of insight, and emotional state. " +
      "A common technique is the funnel approach: begin with broad, open-ended questions to gather general information, then progressively narrow to more specific, focused questions as the interview proceeds. For instance, moving from 'Tell me about your sleep' to 'How many hours are you sleeping on average?' to 'What time do you usually fall asleep?' " +
      "Clinicians should balance open-ended questions with closed questions for clarification and specific diagnostic criteria, but over-reliance on closed questions can make the interview feel interrogative, reduce rapport, and cause the clinician to miss important information the patient would have volunteered if given the opportunity.",
  },
  {
    id: "technique-reflective-listening",
    category: "depression",
    tags: ["communication", "technique", "empathy", "all-categories"],
    technique: "Reflective Listening / Empathic Reflection",
    title: "Reflective Listening and Empathic Reflection",
    content:
      "Reflective listening involves the clinician mirroring back the emotional content or meaning of what the patient has communicated, demonstrating understanding and encouraging deeper exploration. It goes beyond simple paraphrasing by explicitly naming or reflecting the emotional experience underlying the patient's words. " +
      "There are several levels of reflection: simple reflection restates or slightly rephrases what the patient said ('You've been feeling tired'); amplified reflection slightly exaggerates the emotion to encourage the patient to clarify or moderate ('So you feel completely hopeless about everything'); " +
      "double-sided reflection captures ambivalence by reflecting both sides ('On one hand, you want to stop drinking, and on the other hand, it's the only thing that helps you relax'); and deeper or complex reflection makes an inference about the underlying feeling or meaning ('It sounds like beneath the anger, there's a lot of hurt about not feeling valued'). " +
      "Empathic reflection specifically validates the emotional experience: 'It makes sense that you would feel anxious given everything you've been through' or 'I can hear how painful this has been for you.' This is not the same as agreeing with the patient's interpretation of events, but rather acknowledging the legitimacy of their emotional response. " +
      "Research on motivational interviewing and person-centered therapy consistently demonstrates that reflective listening reduces patient defensiveness, strengthens therapeutic alliance, increases patient self-exploration, and supports behavior change. " +
      "Clinicians should aim for a reflection-to-question ratio of approximately two reflections for every question asked, which helps the encounter feel collaborative rather than interrogative.",
  },
  {
    id: "technique-motivational-interviewing",
    category: "substance",
    tags: ["communication", "technique", "motivational-interviewing", "oars", "substance-use"],
    technique: "Motivational Interviewing (OARS)",
    title: "Motivational Interviewing - OARS Framework",
    content:
      "Motivational Interviewing (MI) is an evidence-based, collaborative communication style designed to strengthen a person's own motivation and commitment to change. Developed by William Miller and Stephen Rollnick, MI is particularly effective for substance use disorders, medication adherence, and any clinical scenario involving ambivalence about behavior change. " +
      "The core skills of MI are summarized by the acronym OARS: Open-ended questions invite the patient to explore their own motivations ('What concerns do you have about your drinking?'); Affirmations recognize and reinforce the patient's strengths, values, and past successes ('It took courage for you to come in today'); " +
      "Reflections demonstrate understanding and highlight change talk ('It sounds like your family is really important to you, and you're worried about the impact your use is having on them'); and Summaries collect and link what the patient has shared, reinforcing change talk and setting direction. " +
      "The spirit of MI rests on four pillars: partnership (collaborating rather than prescribing), acceptance (respecting autonomy and affirming worth), compassion (prioritizing the patient's welfare), and evocation (drawing out the patient's own reasons for change rather than providing them). " +
      "A central concept is 'change talk' versus 'sustain talk.' The clinician strategically elicits and reinforces change talk (statements favoring change) while rolling with resistance rather than confronting it. The 'righting reflex,' or the clinician's instinct to fix the patient's problems and argue for change, is counterproductive in MI and often increases resistance. " +
      "MI has strong evidence for reducing alcohol and substance use, improving treatment engagement, and enhancing medication adherence across psychiatric conditions.",
  },
  {
    id: "technique-grounding",
    category: "trauma",
    tags: ["communication", "technique", "grounding", "trauma", "dissociation", "anxiety"],
    technique: "Grounding Techniques",
    title: "Grounding Techniques for Acute Distress",
    content:
      "Grounding techniques are therapeutic interventions designed to help a patient who is experiencing overwhelming anxiety, dissociation, flashbacks, or emotional flooding to reconnect with the present moment and regain a sense of safety and control. They are particularly important in trauma and crisis work. " +
      "The 5-4-3-2-1 sensory grounding exercise is one of the most widely used techniques: the patient is guided to identify five things they can see, four things they can touch, three things they can hear, two things they can smell, and one thing they can taste. This systematic engagement of the senses redirects attention from internal distress to the external environment. " +
      "Physical grounding techniques include: pressing feet firmly into the floor and noticing the sensation; holding an ice cube or cold object; splashing cold water on the face; progressive muscle tension and release; and slow diaphragmatic breathing (inhale for four counts, hold for four, exhale for six to eight counts). " +
      "Cognitive grounding techniques include: stating one's name, the date, and current location aloud; describing the immediate environment in detail; counting backward from 100 by sevens; or reciting a familiar poem or song lyrics. " +
      "When using grounding in a clinical setting, the clinician should use a calm, steady voice and provide clear, simple instructions. It is important to ask permission first when possible: 'I notice you seem to be having a difficult moment. Would it be okay if I guide you through a brief exercise to help you feel more present?' " +
      "Grounding is a stabilization technique, not a processing technique. It should be used to bring the patient back to their window of tolerance before attempting any further exploration of traumatic material.",
  },
  {
    id: "technique-de-escalation",
    category: "crisis",
    tags: ["communication", "technique", "de-escalation", "agitation", "crisis", "safety"],
    technique: "De-escalation / Calm Presence",
    title: "De-escalation and Calm Presence Techniques",
    content:
      "De-escalation is a set of verbal and nonverbal communication strategies used to reduce agitation and prevent aggressive behavior in patients experiencing acute psychiatric distress. It is the first-line intervention for managing agitation and should be attempted before any consideration of physical restraint or involuntary medication. " +
      "Environmental considerations come first: ensure a safe physical space with access to exits for both staff and patient, remove potential weapons or objects that could be thrown, reduce stimulation by lowering lights and noise, and maintain adequate personal space (at least two arm lengths). Never position yourself between the patient and the exit. " +
      "Verbal de-escalation principles include: speak in a calm, low, slow tone; use short, simple sentences; introduce yourself and explain your role; ask the patient what they need and what would help; acknowledge and validate their distress without necessarily agreeing with their interpretation ('I can see you're very upset, and I want to help'); " +
      "offer choices to restore a sense of control ('Would you like to sit down, or would you prefer to stand?'); set clear, respectful limits ('I want to help you, and I need us both to be safe'); avoid arguing, challenging, or making threats; and avoid commands or authoritarian language that can escalate confrontation. " +
      "Nonverbal communication is critical: maintain a relaxed, non-threatening posture; keep hands visible and open; avoid prolonged direct eye contact which can be perceived as confrontational; and do not touch the patient without permission. " +
      "The clinician's own emotional regulation is essential. If the clinician appears anxious, rushed, or angry, the patient is likely to escalate. Projecting calm confidence, even when internally stressed, is a skill that requires practice and self-awareness.",
  },
  {
    id: "technique-safety-assessment-columbia",
    category: "crisis",
    tags: ["communication", "technique", "safety", "columbia", "suicide", "assessment"],
    technique: "Safety Assessment (Columbia Protocol)",
    title: "Safety Assessment - Columbia Suicide Severity Rating Scale Overview",
    content:
      "The Columbia Suicide Severity Rating Scale (C-SSRS) is a validated, evidence-based assessment tool developed at Columbia University that provides a standardized framework for evaluating suicidal ideation and behavior. It is widely used in emergency departments, inpatient units, primary care, and research settings. " +
      "The C-SSRS evaluates suicidal ideation on a five-point ordinal scale: (1) Wish to be dead - 'Have you wished you were dead or wished you could go to sleep and not wake up?'; (2) Nonspecific active suicidal thoughts - 'Have you actually had any thoughts of killing yourself?'; " +
      "(3) Active suicidal ideation with any methods (not plan) without intent to act - 'Have you been thinking about how you might do this?'; (4) Active suicidal ideation with some intent to act, without specific plan - 'Have you had these thoughts and had some intention of acting on them?'; " +
      "(5) Active suicidal ideation with specific plan and intent - 'Have you started to work out or have worked out the details of how to kill yourself, and do you have some intention of carrying out this plan?' " +
      "The tool also assesses intensity of ideation (frequency, duration, controllability, deterrents, and reasons for ideation) and suicidal behavior (actual attempts, interrupted attempts, aborted attempts, and preparatory acts or behavior). " +
      "Based on the assessment, risk is stratified and a corresponding clinical response is indicated. Patients endorsing level 4 or 5 ideation generally require immediate safety intervention, which may include continuous observation, psychiatric consultation, and potential hospitalization. " +
      "Following risk assessment, a collaborative safety plan should be developed using the Stanley-Brown Safety Planning Intervention, which includes: recognizing warning signs, using internal coping strategies, social contacts for distraction, contacting family or friends for help, contacting professionals or agencies, and making the environment safe through means restriction.",
  },
  {
    id: "technique-trauma-informed-care",
    category: "trauma",
    tags: ["communication", "technique", "trauma-informed", "safety", "all-categories"],
    technique: "Trauma-Informed Care",
    title: "Trauma-Informed Care Principles",
    content:
      "Trauma-Informed Care (TIC) is a framework that recognizes the widespread impact of trauma on mental health and integrates this understanding into all aspects of clinical practice. SAMHSA identifies six key principles: safety, trustworthiness and transparency, peer support, collaboration and mutuality, empowerment and choice, and cultural, historical, and gender issues. " +
      "The core question shifts from 'What is wrong with you?' to 'What happened to you?' This reframing reduces stigma, increases patient engagement, and helps clinicians understand symptoms as adaptive responses to traumatic experiences rather than purely pathological processes. " +
      "Practical implementation includes: ensuring physical and emotional safety in the clinical environment; providing predictability by explaining what will happen during the encounter; asking permission before physical examination or discussion of sensitive topics; offering choices wherever possible to restore a sense of control; " +
      "using strengths-based language that acknowledges resilience; recognizing that behaviors such as substance use, self-harm, or avoidance may represent coping strategies developed in response to trauma; and avoiding re-traumatization through coercive practices, unnecessary restraint, or insensitive questioning. " +
      "Clinicians should be aware of their own trauma histories and reactions. Vicarious traumatization and compassion fatigue are occupational hazards that can impair clinical judgment and therapeutic effectiveness. Regular supervision, self-care, and organizational support are essential. " +
      "Trauma-informed interviewing includes letting the patient set the pace of disclosure, normalizing trauma responses ('Many people who've experienced what you have feel that way'), not pressuring for detailed trauma narratives in initial encounters, and being prepared to offer grounding or stabilization if the patient becomes overwhelmed.",
  },
  {
    id: "technique-reality-testing",
    category: "psychosis",
    tags: ["communication", "technique", "psychosis", "reality-testing", "delusions"],
    technique: "Reality Testing (for Psychosis)",
    title: "Reality Testing Techniques for Psychotic Symptoms",
    content:
      "Reality testing in the context of psychosis involves helping the patient examine the accuracy of their perceptions and beliefs in a respectful, non-confrontational manner. It is not about arguing with the patient or insisting their experiences are not real, which typically increases distrust and reinforces delusional thinking. " +
      "Key principles include: first establish rapport and demonstrate genuine interest in the patient's experience before any reality testing; accept the patient's emotional experience as valid even if the content is delusional ('I can see that you're very frightened by what you're hearing'); " +
      "use Socratic questioning to gently introduce alternative perspectives ('Is there any other way to explain what happened?', 'Has anyone else noticed what you've noticed?'); and explore the patient's degree of conviction and insight ('How certain are you about this?', 'Is there any part of you that wonders if this might be related to your illness?'). " +
      "For hallucinations, validate the distress and explore the experience: 'What do the voices say?', 'When are they loudest?', 'Are there times when they are quieter or absent?', 'What helps you cope when you hear them?' Command auditory hallucinations, particularly those directing violence toward self or others, require immediate risk assessment. " +
      "Avoid directly challenging delusions, as this rarely changes the patient's belief and often damages the therapeutic relationship. Instead, focus on the emotional content and functional impact: 'It sounds like believing the government is watching you has been very stressful. How has it affected your sleep and daily routine?' " +
      "Gentle reality testing can be introduced when rapport is established: 'I understand this feels very real to you, and I want to be honest that my experience is different. I'd like us to work together to figure out what's happening.' This honest, collaborative stance preserves both trust and clinical integrity.",
  },
  {
    id: "technique-validation-therapy",
    category: "geriatric",
    tags: ["communication", "technique", "dementia", "geriatric", "validation"],
    technique: "Validation Therapy (for Dementia)",
    title: "Validation Therapy for Dementia Care",
    content:
      "Validation Therapy, developed by Naomi Feil, is a communication approach for interacting with individuals with moderate to severe dementia. Rather than correcting confused or disoriented statements, the clinician validates the emotional truth behind the communication, recognizing that the patient's words, however confused, express genuine feelings and unmet needs. " +
      "Core principles include: never argue, never correct, never say 'don't you remember'; instead, meet the person in their reality. A patient who repeatedly asks for her deceased mother may be expressing a need for comfort and security. Responding with 'Your mother isn't here, she died twenty years ago' causes fresh grief each time. " +
      "Instead, a validation approach might say: 'Tell me about your mother. What was she like?' or 'You miss your mother. She sounds like she was a wonderful person.' This acknowledges the emotional need without reinforcing disorientation or causing unnecessary distress. " +
      "Practical techniques include: using open-ended questions that begin with who, what, where, when, and how (avoid 'why,' which requires complex reasoning); rephrasing the person's statements using their key words; using a calm, warm tone of voice; making genuine eye contact; " +
      "using touch appropriately (gently touching the hand or shoulder if the person is receptive); incorporating music and familiar sensory stimuli; and linking current behavior to past roles and identity ('You were always someone who took care of others'). " +
      "Validation Therapy has been shown to reduce agitation, decrease the use of physical and chemical restraints, improve mood and social interaction, and reduce caregiver stress. It is particularly valuable when reality orientation becomes counterproductive because the patient lacks the cognitive capacity to reorient and becomes distressed by repeated correction.",
  },
  {
    id: "technique-simple-language",
    category: "psychosis",
    tags: ["communication", "technique", "directive", "psychosis", "cognitive-impairment"],
    technique: "Simple Language / Directive Communication",
    title: "Simple Language and Directive Communication",
    content:
      "Simple language and directive communication are essential when working with patients who have cognitive impairment, acute psychosis, severe anxiety, intoxication, or limited health literacy. The goal is to maximize comprehension and reduce confusion while maintaining respect and dignity. " +
      "Key principles include: use short sentences with one idea per sentence; avoid jargon, medical terminology, and abstract concepts; use concrete, specific language ('Take this medication every morning with breakfast' rather than 'Ensure adherence to the prescribed pharmacological regimen'); " +
      "give one instruction at a time and wait for acknowledgment before proceeding; repeat important information using the same words (changing phrasing can increase confusion); and use the patient's name to help orient and focus attention. " +
      "When communicating with a patient experiencing active psychosis or severe cognitive disorganization, reduce the complexity of questions and choices. Instead of 'What would you like to do about your treatment plan?,' try 'Would you like to take the medication now?' Binary choices are more manageable than open-ended options when cognitive resources are limited. " +
      "Visual aids, written instructions, and demonstration can supplement verbal communication. The teach-back method, asking the patient to explain in their own words what they understood, is an effective way to verify comprehension without being condescending: 'I want to make sure I explained that clearly. Can you tell me what you'll do when you get home?' " +
      "Directive communication involves providing clear, calm guidance when the patient's ability to make decisions is acutely impaired, while still respecting autonomy to the greatest extent possible. This includes providing structure ('Let's sit down here,' 'I'd like you to take some slow breaths with me') that can help a disorganized or overwhelmed patient feel contained and safe.",
  },
  {
    id: "technique-non-threatening",
    category: "personality",
    tags: ["communication", "technique", "rapport", "safety", "all-categories"],
    technique: "Non-threatening Approach",
    title: "Non-threatening Approach in Psychiatric Encounters",
    content:
      "A non-threatening approach is fundamental to safe and effective psychiatric care, particularly when working with patients who are paranoid, hypervigilant, agitated, or who have histories of trauma, coercion, or negative experiences with authority figures and the healthcare system. " +
      "Physical positioning and environment: sit at the same level as the patient rather than standing over them; position yourself at an angle rather than directly facing, which can feel confrontational; ensure the patient is closest to the door and has a clear exit path; avoid standing between the patient and the exit; " +
      "keep hands visible; minimize the number of people in the room; and reduce environmental stimulation. Remove or conceal items that could symbolize authority or threat, such as visible restraints or security personnel, when possible. " +
      "Verbal approach: introduce yourself clearly with your name and role; explain the purpose of the encounter; ask permission before asking personal questions ('Would it be okay if I asked you some questions about how you've been feeling?'); " +
      "use collaborative rather than authoritarian language ('Let's figure this out together' rather than 'You need to...'); acknowledge the patient's autonomy ('You don't have to answer anything you're not comfortable with'); and normalize the clinical process ('I ask everyone these questions'). " +
      "Transparency reduces suspicion and anxiety: explain what you are doing and why, what will happen next, and what the patient can expect. Avoid whispering to colleagues in front of the patient, writing notes without explanation, or making phone calls without telling the patient what you are doing. " +
      "For patients with paranoid features, forced cheerfulness or excessive friendliness can increase suspicion. A calm, professional, straightforward demeanor is more reassuring than effusive warmth. Consistency, honesty, and reliability over time build trust more effectively than any single interaction technique.",
  },
];

// ---------------------------------------------------------------------------
// Clinical Interaction Patterns
// ---------------------------------------------------------------------------

const interactionChunks: KnowledgeChunk[] = [
  {
    id: "interaction-building-rapport",
    category: "depression",
    tags: ["interaction", "rapport", "therapeutic-alliance", "all-categories"],
    title: "Building Therapeutic Rapport",
    content:
      "Therapeutic rapport is the foundation upon which all effective psychiatric treatment is built. Research consistently demonstrates that the quality of the therapeutic alliance is one of the strongest predictors of treatment outcomes across all psychiatric diagnoses and therapeutic modalities. " +
      "Key strategies for building rapport include: begin with a warm, professional greeting that includes your name and role; make appropriate small talk before diving into clinical questions; ask the patient what they would like to be called; explain the purpose and structure of the encounter, including approximate duration and what to expect; " +
      "express genuine curiosity about the patient's experience using open-ended questions; listen more than you speak, especially in the early stages; validate the patient's emotions and experiences without judgment; use the patient's own language and terminology when possible; acknowledge the difficulty of seeking help ('It can take a lot of courage to come in and talk about these things'); " +
      "and demonstrate cultural humility by asking about the patient's background and how it might affect their experience of illness and treatment. " +
      "Common rapport-damaging behaviors to avoid: checking the clock or appearing rushed; interrupting; looking at a computer screen while the patient is speaking; using clinical jargon without explanation; making assumptions about the patient's experiences based on demographics; premature reassurance ('Everything will be fine') that can feel dismissive; " +
      "and jumping too quickly to diagnosis or treatment before the patient feels heard. " +
      "For patients who are involuntarily hospitalized or mandated to treatment, rapport building requires additional effort. Acknowledge the coercive context honestly: 'I understand you didn't choose to be here, and I imagine that's frustrating. I'd still like to understand what's been going on from your perspective.' " +
      "Trust is built through consistent, reliable behavior over time. Following through on promises, being transparent about clinical decisions, and admitting when you don't know something all contribute to a strong therapeutic relationship.",
  },
  {
    id: "interaction-managing-resistance",
    category: "substance",
    tags: ["interaction", "resistance", "defensiveness", "motivational-interviewing"],
    title: "Managing Patient Resistance and Defensiveness",
    content:
      "Patient resistance and defensiveness are common clinical phenomena that, when handled skillfully, can become opportunities for therapeutic engagement rather than obstacles to care. The concept of resistance has evolved significantly: in motivational interviewing, 'resistance' is reframed as 'sustain talk' or a signal that the clinician is moving too fast or in a direction the patient is not ready to go. " +
      "Recognizing resistance: common manifestations include arguing or disagreeing, interrupting, denying problems, ignoring or not responding, changing the subject, minimizing concerns ('It's not that bad'), blaming others, making excuses, and expressing hostility toward the clinician or the treatment process. " +
      "Strategies for managing resistance include: roll with it rather than opposing it directly, as arguing tends to strengthen the resistant position; use simple reflections to acknowledge the patient's perspective ('You don't think your drinking is a problem'); " +
      "use amplified reflections with caution to evoke the patient's own counterarguments ('So there's absolutely nothing about your current situation that concerns you at all'); shift focus to a less threatening topic and return later; emphasize personal choice and control ('Ultimately, this is your decision'); " +
      "reframe the situation ('You've survived a lot, and the strategies that got you through those experiences are understandable even if they're causing problems now'); and explore the function of the resistant behavior ('What would it mean for you if you agreed there was a problem?'). " +
      "Clinicians should examine their own contribution to resistance. The 'righting reflex,' or the impulse to correct, educate, and fix, often triggers defensive responses. Meeting the patient where they are, even if that place is pre-contemplative, is more productive than pushing for change the patient is not ready to make. " +
      "Document resistance patterns as clinically relevant information rather than labeling the patient as 'noncompliant' or 'difficult.' Persistent resistance may indicate unaddressed trauma, personality factors, cultural misunderstanding, or a mismatch in treatment goals that warrants further exploration.",
  },
  {
    id: "interaction-emotional-escalation",
    category: "crisis",
    tags: ["interaction", "escalation", "emotional-regulation", "crisis"],
    title: "Responding to Emotional Escalation",
    content:
      "Emotional escalation in clinical encounters can range from tearfulness and raised voices to severe agitation and verbal threats. The clinician's response in these moments is critical for patient safety, therapeutic outcome, and the clinician's own well-being. " +
      "Recognizing early signs of escalation: increased volume or rate of speech, pacing or restlessness, clenched fists or jaw, flushed face, rapid breathing, fixed stare, abrupt changes in affect, and verbal expressions of frustration or anger. Early intervention when these signs first appear is far more effective than responding after full escalation. " +
      "Immediate response strategies: remain calm and regulate your own physiological response (slow your breathing, lower your shoulders, unclench your hands); lower your voice and slow your speech rate, as this tends to be mirrored by the patient; " +
      "validate the emotion explicitly ('I can see you're very upset right now, and I want to understand what's happening'); avoid defensive responses or counterattacks; do not take verbal aggression personally; offer concrete options to help the patient regain control ('Would you like a glass of water?', 'Would it help to take a few minutes before we continue?'). " +
      "If escalation continues: set clear, calm limits ('I want to help you, and I need us to be able to talk without shouting so I can understand what you need'); offer a change of environment ('Let's step outside for a moment of fresh air'); involve other staff if there is a safety concern; and know when to disengage and allow the patient time to self-regulate before re-engaging. " +
      "After an escalation episode, debriefing is important for both the patient and the clinical team. With the patient, acknowledge what happened without blame: 'I know that was a difficult moment. I'm glad we got through it. Can we talk about what triggered that?' With the team, review what happened, what worked, and what could be improved, and address any emotional impact on staff.",
  },
  {
    id: "interaction-sensitive-topics",
    category: "crisis",
    tags: ["interaction", "sensitive-topics", "suicidality", "substance-use", "assessment"],
    title: "Discussing Sensitive Topics: Suicidality and Substance Use",
    content:
      "Discussing suicidality and substance use are among the most important and challenging aspects of psychiatric interviewing. Many clinicians, particularly those in training, experience anxiety about raising these topics, fearing they might upset the patient, plant ideas, or damage rapport. Research consistently shows that asking about suicidality does not increase suicidal ideation and in fact often provides relief to patients who have been silently carrying these thoughts. " +
      "Approaching suicidality: normalize the conversation by transitioning smoothly ('Some people who feel this down begin to have thoughts that life isn't worth living. Has anything like that crossed your mind?'); use direct, clear language rather than euphemisms (say 'suicide' or 'killing yourself' rather than 'hurting yourself,' which may be interpreted as self-harm without suicidal intent); " +
      "ask in a graduated fashion, moving from passive ideation to active ideation to plan and intent; maintain a calm, nonjudgmental demeanor regardless of the patient's response; listen without immediately jumping to safety contracts or hospitalization; and thank the patient for their honesty ('I appreciate you sharing that with me. It helps me understand how much pain you're in'). " +
      "Approaching substance use: use a matter-of-fact, non-moralistic tone; normalize screening by stating that you ask all patients about substances; begin with less stigmatized substances (caffeine, tobacco, alcohol) before asking about illicit drugs; " +
      "use quantity and frequency questions ('On a day when you drink, how many drinks do you typically have?') rather than 'Do you have a drinking problem?'; ask about all routes of administration when relevant; explore consequences without labeling ('Has your use ever caused problems for you at work or in relationships?'); " +
      "and be alert to minimization, which is common and does not indicate deception but rather ambivalence and shame. Responding to disclosure with curiosity rather than judgment builds trust: 'Thank you for being honest with me. Tell me more about what your use looks like on a typical week.'",
  },
  {
    id: "interaction-cultural-sensitivity",
    category: "perinatal",
    tags: ["interaction", "cultural-sensitivity", "diversity", "all-categories"],
    title: "Cultural Sensitivity in Psychiatric Interviews",
    content:
      "Cultural factors profoundly influence how mental illness is experienced, expressed, understood, and treated. Culturally sensitive psychiatric interviewing requires the clinician to recognize their own cultural assumptions, understand the patient's cultural context, and adapt their approach accordingly without resorting to stereotypes. " +
      "The DSM-5 Cultural Formulation Interview (CFI) provides a structured approach with four domains: (1) Cultural Definition of the Problem - how the patient and their community understand the illness ('What do you think is causing your problem?', 'Is there a name for it in your community?'); " +
      "(2) Cultural Perceptions of Cause, Context, and Support - beliefs about etiology, role of family and community, and available social support; (3) Cultural Factors Affecting Self-Coping and Past Help-Seeking - traditional remedies, religious practices, prior experiences with healthcare; " +
      "(4) Cultural Factors Affecting Current Help-Seeking - barriers to treatment, preferences for treatment type, and the patient-clinician relationship across cultural difference. " +
      "Key considerations include: idioms of distress vary across cultures (somatic complaints may be the primary expression of depression in some cultures; 'nervios' in Latin American communities encompasses a range of anxiety and stress-related symptoms); " +
      "eye contact, personal space, touch, and gender dynamics in clinical encounters vary significantly across cultures; family involvement in treatment decisions varies (some cultures prioritize collective over individual decision-making); " +
      "immigration status, acculturation stress, discrimination, and historical trauma (such as historical mistreatment of racial and ethnic minorities in psychiatric settings) may affect trust and engagement; and the use of professional interpreters rather than family members is essential when there is a language barrier, as family members may censor sensitive information. " +
      "Cultural humility, which involves ongoing self-reflection and learning rather than assuming mastery of any culture, is more effective than cultural competence as a clinical stance.",
  },
  {
    id: "interaction-ending-encounter",
    category: "bipolar",
    tags: ["interaction", "closing", "discharge", "follow-up", "all-categories"],
    title: "Ending a Clinical Encounter Effectively",
    content:
      "The conclusion of a psychiatric encounter is as clinically important as the opening. A well-structured ending consolidates the work done during the session, ensures the patient leaves with a clear understanding of the plan, and sets the stage for continued engagement in treatment. " +
      "Signal the approaching end of the encounter in advance: 'We have about ten minutes left, so I'd like to make sure we cover the most important things before we finish.' This prevents the patient from introducing critical information in the final moments (sometimes called 'doorknob disclosures') without adequate time to address it. " +
      "If a doorknob disclosure occurs and the content is clinically significant (e.g., the patient mentions suicidal ideation as they are leaving), the clinician must prioritize safety over schedule: 'What you just said is really important, and I want to make sure we address it. Let's sit back down for a few more minutes.' " +
      "Summarize key points from the encounter: 'Today we talked about your difficulty sleeping, your increased anxiety at work, and the medication options. Here's what we agreed on...' Ask the patient to confirm or correct the summary. " +
      "Ensure the patient understands the treatment plan, including medication changes, follow-up appointments, referrals, and what to do in a crisis. Provide written instructions when possible. Use the teach-back method for critical information: 'Can you tell me what you'll do if you start feeling like you want to hurt yourself before our next appointment?' " +
      "End with validation and encouragement: 'Thank you for sharing so openly today. I know these conversations aren't easy. I'll see you in two weeks, and if anything comes up before then, please don't hesitate to call.' A warm, professional closing reinforces the therapeutic relationship and increases the likelihood that the patient will return for follow-up care.",
  },
];

// ---------------------------------------------------------------------------
// Emergency Medicine — communication & triage framework chunks
// These are framework-level chunks (SPIKES, de-escalation, SBAR, dual-track
// communication). They describe communication process, not clinical dosing,
// so they stay focused on teachable communication behaviour.
// ---------------------------------------------------------------------------

const emergencyChunks: KnowledgeChunk[] = [
  {
    id: "er-spikes-bad-news",
    specialty: "emergency",
    category: "bad_news",
    tags: ["communication", "spikes", "breaking-bad-news", "family"],
    technique: "SPIKES",
    title: "SPIKES: Breaking Bad News in Acute Settings",
    content:
      "SPIKES (Baile et al., 2000) is the standard framework for delivering bad news to patients and families in acute care. It has six steps. " +
      "S — Setting: Arrange a private, quiet space. Sit down. Silence pagers. Have tissues available. Introduce yourself and anyone else present. Confirm the right person/family is present. " +
      "P — Perception: Before delivering news, briefly assess what the family already knows or suspects. Ask 'What have you been told so far?' or 'What were you thinking on the way here?' This calibrates your starting point and reveals denial, misunderstanding, or realistic suspicion. " +
      "I — Invitation: Get permission to share. 'Is it okay if I tell you what we found?' Most families say yes; asking signals respect. " +
      "K — Knowledge: Deliver the news with a warning shot first: 'I'm afraid I have very difficult news.' Then in plain, unambiguous language: 'He died.' Not 'passed on', not 'we lost him'. Wait. Then brief context. " +
      "E — Emotions: Respond to the emotional reaction, not the information request that comes with it. Silence is appropriate and powerful. Name the emotion you see: 'I can see this is devastating.' Do not rush. " +
      "S — Summary & Strategy: Only after the initial wave of emotion. Offer concrete next steps: seeing the body, calling family, paperwork. Offer to stay or to return.",
  },
  {
    id: "er-de-escalation",
    specialty: "emergency",
    category: "intox_er",
    tags: ["communication", "de-escalation", "safety", "agitation", "intoxication"],
    technique: "Verbal De-escalation",
    title: "Verbal De-escalation of Agitated Patients (BETA / Project BETA)",
    content:
      "Project BETA (Best practices in Evaluation and Treatment of Agitation, 2012) consensus recommends verbal de-escalation as the first-line intervention for agitated patients in the ED before any pharmacological or physical restraint. Ten domains: " +
      "1. Respect personal space: maintain at least 2 arm-lengths distance; don't loom. " +
      "2. Do not be provocative: keep hands visible, non-threatening body language, avoid extended direct eye contact that may feel like a stare. " +
      "3. Establish verbal contact: one clinician as primary communicator; too many voices escalate. " +
      "4. Be concise and keep it simple: short sentences, repeat as needed; agitated patients process poorly. " +
      "5. Identify wants and feelings: 'Can you tell me what you need right now?' " +
      "6. Listen closely to what the patient is saying: let them finish sentences; do not interrupt. " +
      "7. Agree or agree to disagree: agree with what you can honestly agree with ('Yes, waiting has been frustrating'); do not lie to placate. " +
      "8. Lay down the law and set clear limits: 'I want to help you, and I can't do that if you throw things. Here is what we can do.' Offer choices. " +
      "9. Offer choices and optimism: 'Would you like water or juice? Would you like to sit or stand?' Choice restores agency. " +
      "10. Debrief the patient and staff afterward, regardless of outcome.",
  },
  {
    id: "er-dual-track-peds",
    specialty: "emergency",
    category: "trauma",
    tags: ["communication", "pediatric", "family-centered", "dual-track"],
    technique: "Dual-Track Communication",
    title: "Dual-Track Communication: Pediatric Patient + Anxious Parent",
    content:
      "Pediatric ED encounters almost always involve two emotional channels: the child (often quiet, frightened, watching the adults for cues) and the parent (often highly anxious, guilt-ridden, seeking reassurance). Addressing only one track destabilizes the other. " +
      "Principle 1 — Acknowledge both channels in the first 60 seconds. Enter the room, greet the child first at eye level in age-appropriate language, then the parent with a brief reassuring nod. The child calms when they see the parent being treated respectfully; the parent calms when they see the clinician taking the child seriously. " +
      "Principle 2 — Use the child's name; use concrete, sensory language ('this will feel cold', 'you might feel a small pinch'). Avoid medical jargon with the child; translate the same content into full clinical language for the parent afterward. " +
      "Principle 3 — When the parent is spiraling (self-blaming, repetitive questioning), name it gently but briefly: 'I can see this is really hard. Lily is doing well and I need you with her — can we take a breath together?' Redirect to action: 'You can help by holding her hand.' " +
      "Principle 4 — Give the child choice where possible ('do you want the sticker now or after?') to restore a sense of control. Never force cooperation for non-urgent tasks. " +
      "Principle 5 — Close the loop with both: give the child a simple summary ('you were so brave; you're going home') and the parent the clinical plan in full.",
  },
  {
    id: "er-shared-uncertainty",
    specialty: "emergency",
    category: "cardiac",
    tags: ["communication", "uncertainty", "chest-pain", "trust"],
    technique: "Shared Uncertainty",
    title: "Acknowledging Uncertainty in Undifferentiated Chest Pain",
    content:
      "One of the most common communication failures in the ED is how clinicians handle diagnostic uncertainty with anxious patients — especially young adults presenting with chest pain where the differential is broad and the workup unfolds over hours. " +
      "The failure mode: 'Over-reassurance' ('You're too young for a heart attack') undermines trust because the patient can tell it isn't based on complete information yet. When a test eventually reveals something, or the symptoms persist, the patient feels dismissed and loses trust in the system. " +
      "The alternative: Shared Uncertainty. Name the uncertainty explicitly and invite the patient into the process. 'Chest pain like yours can come from a few different places. Our job in the next 30–60 minutes is to rule out the dangerous ones first — a blood test and an ECG. Then we talk about what else it could be.' " +
      "This approach is evidence-supported (Hillen et al., 2017) to INCREASE patient trust and adherence compared with false reassurance, because it matches the patient's own inner experience (they know something is uncertain; pretending otherwise is gaslighting). " +
      "Practical phrases: 'I don't have the full picture yet, and here's how we'll get it.' 'I can't tell you it's nothing until the labs are back, and I won't pretend to.' 'Your instinct that something is wrong is reasonable — let's find out together what it is.' " +
      "Pair with co-planning the next 30 minutes: gives the patient something concrete to expect and reduces the 'what is happening' anxiety that drives catastrophising.",
  },
  {
    id: "er-sbar-handoff",
    specialty: "emergency",
    category: "team",
    tags: ["communication", "sbar", "handoff", "team"],
    technique: "SBAR",
    title: "SBAR: Structured Clinical Handoff",
    content:
      "SBAR (Situation, Background, Assessment, Recommendation) is the standard structured handoff used in emergency and acute care to compress a complex case into 30–60 seconds without losing critical information. Originally developed for the US Navy, adopted widely after IHI promotion (Leonard et al., 2004). " +
      "S — Situation: Who is the patient, where are they, what is the most urgent current problem? 'I'm calling about Mr. Lin, bed 14, 58M with increasing shortness of breath over the last hour.' " +
      "B — Background: Relevant history in one or two sentences. 'He came in with abdominal pain 4 hours ago, was being worked up for cholecystitis, and now is saturating 88% on room air.' " +
      "A — Assessment: What you think is happening. If you're uncertain, say so: 'I think this might be a PE but I'm not sure; it could also be CHF given his history.' " +
      "R — Recommendation: What you want the receiver to do. Be specific. 'I need you to come assess him now' is better than 'I'm worried about him.' " +
      "SBAR is also effective in ED-to-family communication when abbreviated: 'Here's what we found [S], here's what we already knew [B], here's what I think it is [A], here's what we're going to do next [R].'",
  },
  {
    id: "er-stroke-family-urgency",
    specialty: "emergency",
    category: "stroke",
    tags: ["communication", "stroke", "family", "urgency", "plain-language"],
    technique: "Time-Critical Framing",
    title: "Stroke Alerts: Explaining Time Pressure Without Erasing the Patient",
    content:
      "Stroke-alert communication has two simultaneous tasks: keep the patient as the primary person in the room while helping family understand why the team is moving quickly. Do not talk only to the family if the patient has aphasia or dysarthria; assume comprehension unless proven otherwise. " +
      "Use short, plain-language explanations: 'We are worried about a stroke because the weakness and speech change started suddenly. Some treatments depend on time, so the team is moving quickly while we keep explaining what is happening.' " +
      "Family members often ask for certainty about disability or recovery before the team has enough information. Avoid false reassurance. Acknowledge uncertainty, name what is known now, and give the next decision point. " +
      "A practical pattern is: address the patient by name, explain the immediate concern, explain why time matters, invite one key family question, then close the loop with when you will update them next.",
  },
  {
    id: "er-dyspnea-brief-communication",
    specialty: "emergency",
    category: "respiratory",
    tags: ["communication", "dyspnea", "asthma", "adolescent", "parent"],
    technique: "Brief Coaching",
    title: "Respiratory Distress: Communicating in Short Breath-Safe Turns",
    content:
      "When patients are short of breath, communication itself can worsen distress if questions are long or require narrative answers. Use breath-safe questions: yes/no, one-word choices, or short prompts. Say explicitly, 'I'll ask short questions so you do not have to use too much breath.' " +
      "For adolescents with a parent present, preserve agency even during acute care. Address the adolescent first when possible, then invite the parent to add context. This prevents the patient from becoming invisible in a high-anxiety room. " +
      "Parent reassurance should be concrete and behavioral: 'We are watching his breathing closely. Right now I need you to help by staying calm and letting him answer the short questions he can answer.' Avoid vague reassurance such as 'Don't worry.' " +
      "Coaching should be brief, calm, and paced: name one action at a time, pause, and avoid over-talking while the patient is working to breathe.",
  },
  {
    id: "er-overdose-harm-reduction",
    specialty: "emergency",
    category: "overdose",
    tags: ["communication", "overdose", "opioid", "harm-reduction", "stigma"],
    technique: "Harm Reduction",
    title: "After Naloxone: Stigma-Free Engagement and Harm-Reduction Conversation",
    content:
      "After overdose reversal, patients often feel shame, withdrawal symptoms, fear, or anger. Judgmental language ('addict', 'dirty', 'clean', 'abuse') reduces disclosure and increases the chance the patient leaves before safety planning. Use neutral language: 'opioid use', 'overdose', 'substances', 'staying safer.' " +
      "Start with survival and respect: 'I'm glad you are alive. I am not here to lecture you. I would like to understand what happened and talk about how to lower the chance this happens again.' " +
      "Ask permission before harm-reduction teaching. Practical topics include not using alone, recognizing fentanyl contamination risk, naloxone access, and who can be called for support. Keep the frame practical, not moral. " +
      "Motivational interviewing fits the ED when brief: ask what the patient makes of the overdose, reflect ambivalence, affirm any survival-oriented choice, and offer options rather than a single demanded plan.",
  },
  {
    id: "er-sexual-assault-trauma-informed",
    specialty: "emergency",
    category: "assault",
    tags: ["communication", "sexual-assault", "trauma-informed", "consent", "forensic"],
    technique: "Control and Choice",
    title: "Sexual Assault Care: Control, Consent, and Options",
    content:
      "Trauma-informed sexual assault care prioritizes safety, choice, collaboration, trustworthiness, and empowerment. The patient should know that medical care, forensic evidence collection, advocacy, and police involvement are distinct options that may have different consent requirements depending on jurisdiction. " +
      "Use permission before every topic and action: 'Would it be okay if I explain the options?' 'You can stop me at any time.' 'You do not have to answer that now.' This restores control after a violation of control. " +
      "Avoid why-questions that sound like blame: 'Why did you go there?' 'Why did you wait?' Instead ask clinically relevant questions with a reason: 'I ask this because it affects what medical care we offer.' " +
      "Dissociation may look like flat affect, silence, or fragmented answers. Do not mistake this for indifference. Slow down, summarize choices, and check what the patient wants to happen next.",
  },
  {
    id: "er-sickle-cell-pain-bias",
    specialty: "emergency",
    category: "pain",
    tags: ["communication", "pain", "sickle-cell", "bias", "trust"],
    technique: "Bias Repair",
    title: "Sickle Cell Pain Crisis: Validation and Bias Repair",
    content:
      "Patients with sickle cell disease frequently report being disbelieved, stigmatized, or labeled as drug-seeking during acute pain visits. Communication must actively repair trust, not merely avoid overtly biased language. " +
      "Begin by acknowledging pain and expertise: 'I believe you are in severe pain. You know your body and what has helped in past crises; I want to hear that.' This does not replace clinical assessment; it makes assessment possible. " +
      "Avoid making the patient prove they deserve relief through perfect politeness, visible distress, or repeated storytelling. Ask focused questions that connect to the plan, and explain delays transparently if they occur. " +
      "Bias repair phrases can be simple: 'I'm sorry you've had experiences where you were not believed. I don't want that to happen here. Let's make a plan together and I will keep you updated.'",
  },
  {
    id: "er-early-pregnancy-loss",
    specialty: "emergency",
    category: "obstetric_er",
    tags: ["communication", "pregnancy-loss", "bad-news", "empathy", "uncertainty"],
    technique: "Warning Shot",
    title: "Early Pregnancy Bleeding: Empathic Disclosure and Uncertainty",
    content:
      "Early pregnancy bleeding in the ED often requires communication before all emotional or diagnostic uncertainty is resolved. Patients may be waiting for one word: heartbeat. Use a warning shot before difficult news and plain language after it. " +
      "Avoid minimizing phrases such as 'at least it was early' or 'you can try again.' These usually increase isolation. Instead say, 'I am so sorry. This is not your fault.' " +
      "If the diagnosis is uncertain, separate what is known from what is still being checked: 'The ultrasound today does not show what we hoped to see. There are a few possibilities, and this is what we need to do next.' " +
      "After the first emotional response, patients may ask practical questions about pain, bleeding, follow-up, or telling a partner. Answer in small chunks and pause frequently; grief and information processing compete for attention.",
  },
  {
    id: "er-geriatric-fall-disposition",
    specialty: "emergency",
    category: "geriatric_er",
    tags: ["communication", "older-adult", "fall", "capacity", "family"],
    technique: "Respectful Risk Framing",
    title: "Older Adult Falls: Dignity, Capacity, and Shared Safety Planning",
    content:
      "Older adult fall visits often become a conflict between family safety concerns and the patient's fear of losing independence. The clinician should speak directly to the patient, not about the patient, unless cognition or urgency requires otherwise. " +
      "Capacity-oriented communication asks the patient to explain their understanding of what happened, what the risks are, what options exist, and why they prefer one option. This is more respectful and more informative than asking a family member to decide by default. " +
      "Risk framing works best when connected to the patient's goal: 'You want to get home to your cat. My worry is another fall tonight. Let's talk about what would make going home safer.' " +
      "Invite family input without letting it dominate: 'I want to hear Mark's concerns, and I also want Evelyn to tell us what matters most to her.' Shared safety plans can include mobility support, observation, follow-up, and clear return precautions, tailored to the clinical situation.",
  },
  {
    id: "er-sepsis-family-explanation",
    specialty: "emergency",
    category: "sepsis",
    tags: ["communication", "sepsis", "family", "uncertainty", "sbar"],
    technique: "SBAR for Families",
    title: "Possible Sepsis: Structured Family Updates During Acute Evaluation",
    content:
      "When a patient is confused, febrile, or clinically changing, family members often read team urgency as either panic or secrecy. A structured family update reduces fear while preserving appropriate urgency. " +
      "Use an abbreviated SBAR for families: Situation ('He is confused and has signs of infection'), Background ('You told us he was normal yesterday'), Assessment ('We are worried his body may be reacting strongly to infection'), Recommendation/Plan ('We are starting urgent tests and treatment and will update you in 20 minutes'). " +
      "Avoid false reassurance such as 'Don't worry.' A better phrase is, 'I am worried enough to move quickly, and I will tell you what we are doing.' This names urgency without abandoning the family. " +
      "Give families a useful role: medication history, baseline cognition, recent symptoms, allergies, and contact person. Clear roles can convert helpless anxiety into collaboration.",
  },
];

// ---------------------------------------------------------------------------
// Multi-specialty communication chunks
// ---------------------------------------------------------------------------

const specialtyCommunicationChunks: KnowledgeChunk[] = [
  {
    id: "internal-diabetes-agenda-mi",
    specialty: "internal",
    category: "chronic_mgmt",
    tags: ["communication", "diabetes", "adherence", "agenda-setting", "motivational-interviewing"],
    technique: "Agenda Setting",
    title: "Chronic Disease Visits: Agenda Setting Before Advice",
    content:
      "In chronic disease follow-up, resistance often reflects practical barriers, shame, or competing priorities rather than lack of knowledge. Start by asking what the patient wants to make sure is covered, then add the clinician's agenda transparently. " +
      "A useful structure is: elicit the patient's view, ask permission to share the clinical concern, connect numbers to personally meaningful outcomes, then negotiate one realistic next step. Avoid labels like 'non-compliant'; use neutral descriptions such as 'it has been hard to take the medication consistently.' " +
      "Motivational interviewing skills include open questions, affirmations, reflections, and summaries. Reflections of ambivalence are especially useful: 'Part of you wants to avoid diabetes complications, and part of you needs a plan that works during long driving shifts.'",
  },
  {
    id: "internal-heartfailure-teachback",
    specialty: "internal",
    category: "chronic_mgmt",
    tags: ["communication", "heart-failure", "discharge", "teach-back", "caregiver"],
    technique: "Teach-Back",
    title: "Post-discharge Heart Failure Teaching: Chunk and Check",
    content:
      "After hospitalization, patients often receive many new instructions when attention and memory are poor. Chunk-and-check communication improves understanding: explain one small topic, pause, ask what questions came up, then ask the patient to teach back the plan in their own words. " +
      "For heart failure discharge conversations, prioritize the warning signs and daily routines that prevent readmission: daily weight trend, medication schedule, salt and fluid plan when applicable, and when to call the clinic. " +
      "When family caregivers are present, include them without bypassing the patient's agency. Ask the patient first, then invite the caregiver to add observations or support tasks.",
  },
  {
    id: "internal-copd-discharge-smoking",
    specialty: "internal",
    category: "respiratory",
    tags: ["communication", "copd", "discharge", "smoking", "teach-back", "shame"],
    technique: "Breath-Safe Teaching",
    title: "COPD Discharge: Safety Teaching Without Smoking Shame",
    content:
      "Patients leaving the hospital after breathing symptoms often listen through fear: 'Will I get short of breath again at home?' Begin with the patient's top concern before listing instructions. Use short, concrete chunks about warning signs, inhaler routine, follow-up, and when to seek urgent help, then ask for teach-back. " +
      "Smoking can trigger shame and defensiveness. Avoid blame statements such as 'you have to stop or this will happen again.' A more useful frame is, 'Nicotine is hard to quit, and our job is to help you breathe safely while we build a plan that fits your life.' " +
      "Separate immediate discharge safety from longer-term behavior change. This lets the patient absorb the home plan while still opening a respectful door to cessation support.",
  },
  {
    id: "internal-anticoag-risk-framing",
    specialty: "internal",
    category: "med_safety",
    tags: ["communication", "atrial-fibrillation", "anticoagulation", "risk-framing", "shared-decision-making"],
    technique: "Risk Framing",
    title: "Anticoagulation Decisions: Compare Stroke and Bleeding Risks Clearly",
    content:
      "Medication safety conversations become easier when risks are presented in the same denominator and time frame. Instead of saying 'low risk' or 'high risk,' compare what may happen to 100 people like the patient over a defined period, and check what matters most to them. " +
      "Name both sides of the decision: anticoagulation can reduce stroke risk, and it can increase bleeding risk. Avoid persuading before understanding. Ask, 'What worries you more: a stroke, a serious bleed, daily medication burden, or something else?' " +
      "End with teach-back and a reversible plan: what the patient decided today, what warning signs matter, and when the decision should be revisited.",
  },
  {
    id: "internal-renal-dialysis-planning",
    specialty: "internal",
    category: "renal",
    tags: ["communication", "kidney-disease", "dialysis", "values", "family", "planning"],
    technique: "Values Elicitation",
    title: "Advanced Kidney Disease: Plan Around Values Before Modality Details",
    content:
      "When dialysis planning is introduced, patients may hear it as a loss of independence or a burden on family. Start by asking what the patient understands and what a good day looks like, then connect options to those values. " +
      "If family members push for a single answer, explicitly protect the patient's voice: 'I want to hear your daughter's hopes, and I also want to understand what matters most to you.' " +
      "Use ask-tell-ask: ask what they know, tell a small amount about why planning now matters, then ask how that information lands. This supports shared planning without forcing an immediate decision.",
  },
  {
    id: "internal-liver-hope-honesty",
    specialty: "internal",
    category: "liver",
    tags: ["communication", "liver-disease", "alcohol-use", "prognosis", "hope-with-honesty", "serious-illness"],
    technique: "Hope with Honesty",
    title: "Alcohol-related Liver Disease: Honest Prognosis Without Moral Judgment",
    content:
      "Patients with alcohol-related illness often anticipate blame. Use person-first language and avoid labels that collapse the person into the disease. Acknowledge that alcohol change is difficult and that shame can make care harder. " +
      "For direct prognosis questions, first ask what the patient has been told and how much detail they want. Then give a warning shot before serious news: 'I wish the news were easier.' Pair honesty with a concrete commitment to ongoing care. " +
      "Hope can shift from cure to achievable goals: symptom relief, time with family, treatment support, or making decisions while the patient can still speak for themselves.",
  },
  {
    id: "internal-fever-isolation-uncertainty",
    specialty: "internal",
    category: "infectious",
    tags: ["communication", "fever", "infection-control", "isolation", "uncertainty", "stigma"],
    technique: "Uncertainty Framing",
    title: "Fever and Isolation: Explain Precautions as Protection, Not Punishment",
    content:
      "Infection precautions can feel stigmatizing when the reason is unclear. Explain what is known, what is still being tested, and what the precautions are protecting: the patient, other patients, staff, and visitors. " +
      "Avoid vague phrases like 'just policy.' Say, 'We do not yet know what is causing the fever, so we are using extra protection while tests are pending.' Then name when the team expects the next update. " +
      "Ask about practical worries such as family visits, work, childcare, or privacy. Addressing these worries can reduce the feeling of being isolated as a person rather than medically isolated as a precaution.",
  },
  {
    id: "internal-anemia-diagnostic-uncertainty",
    specialty: "internal",
    category: "diagnostic",
    tags: ["communication", "anemia", "diagnostic-uncertainty", "cancer-worry", "safety-netting"],
    technique: "Shared Uncertainty",
    title: "Unexplained Anemia: Share Uncertainty While Keeping Momentum",
    content:
      "When patients fear cancer or another serious diagnosis, premature reassurance can sound dismissive. Name the concern directly: 'It makes sense that cancer is on your mind.' Then separate possible causes from conclusions. " +
      "Use a map of the diagnostic process: what the current result shows, what it does not show, which tests come next, and when results will be reviewed. This keeps uncertainty shared rather than abandoned. " +
      "Safety-netting should be specific: symptoms that need urgent contact, who to call, and the expected timeline. The goal is to prevent the patient from feeling that they must monitor everything alone.",
  },
  {
    id: "internal-polypharmacy-deprescribing",
    specialty: "internal",
    category: "med_safety",
    tags: ["communication", "polypharmacy", "falls", "medication-reconciliation", "deprescribing", "caregiver"],
    technique: "Medication Reconciliation",
    title: "Medication Review After Falls: Deprescribing as Active Care",
    content:
      "Older adults may hear medication reduction as abandonment. Reframe deprescribing as an active safety intervention: 'We are checking whether any medicine that once helped may now be adding risk.' " +
      "Start with medication reconciliation using the patient's real routine rather than only the chart. Ask what they actually take, skip, split, borrow, or use over the counter. Involve caregivers with the patient's permission and keep the patient addressed as the primary decision-maker. " +
      "When stopping or changing a medication, state the reason, what to watch for, and when the plan will be reviewed. A visible follow-up plan reduces fear that care is being withdrawn.",
  },
  {
    id: "internal-hyponatremia-plain-language",
    specialty: "internal",
    category: "diagnostic",
    tags: ["communication", "hyponatremia", "lab-results", "plain-language", "chunk-and-check"],
    technique: "Plain Language",
    title: "Low Sodium Admission: Make Abstract Lab Results Concrete",
    content:
      "Lab abnormalities can feel arbitrary when the patient feels only mildly unwell. Translate the lab into a simple clinical meaning without overloading physiology: 'This number tells us the balance of water and salt in your blood is off enough that we should correct it carefully.' " +
      "Use chunk-and-check for each part of the plan: monitoring, fluid instructions when used, repeat labs, and symptom watch. Ask the patient to explain back the reason for the next step, not just repeat instructions. " +
      "Avoid implying the patient caused the result by eating the wrong food unless that is clearly part of the assessment. Many patients hear 'sodium' and assume blame.",
  },
  {
    id: "internal-hiv-stigma-safe",
    specialty: "internal",
    category: "sensitive",
    tags: ["communication", "hiv", "new-diagnosis", "confidentiality", "stigma", "linkage-to-care"],
    technique: "Stigma-Safe Language",
    title: "New HIV Diagnosis: Stabilize Emotion Before Education",
    content:
      "After a new HIV diagnosis, the first need is often emotional stabilization and privacy, not a full lecture. Pause, name the shock, and ask what the patient is most afraid will happen next. " +
      "Explain confidentiality in plain language, including who has access to information in the clinical setting and what follow-up communication will look like. Ask about safe contact methods before leaving messages or sending materials. " +
      "Use modern, nonfatalistic language: HIV is a serious diagnosis with effective long-term care, and the next step is linkage to a team that can help. Avoid overpromising, but counter catastrophic assumptions.",
  },
  {
    id: "internal-weight-stigma-repair",
    specialty: "internal",
    category: "chronic_mgmt",
    tags: ["communication", "weight-stigma", "metabolic-syndrome", "agenda-setting", "trust-repair"],
    technique: "Weight Stigma Repair",
    title: "Metabolic Follow-up: Ask Permission Before Discussing Weight",
    content:
      "Patients who have experienced weight stigma may arrive braced for judgment. Repair starts with acknowledging that medical visits can feel harmful and asking permission before discussing weight or body size. " +
      "Focus on health behaviors and measurable goals the patient chooses, rather than using shame as leverage. Useful language is, 'Would it be okay if we talked about the lab results and what changes feel realistic for you right now?' " +
      "If trust has been damaged, do not rush to advice. Use agenda setting, affirm what the patient is already doing, and create a follow-up plan that the patient can imagine actually living with.",
  },
  {
    id: "surgery-consent-risk-framing",
    specialty: "surgery",
    category: "consent",
    tags: ["communication", "informed-consent", "risk-framing", "urgent-surgery"],
    technique: "Shared Decision-Making",
    title: "Surgical Consent: Explain Options, Risks, and Tradeoffs",
    content:
      "High-quality surgical consent is a conversation, not a signature. The clinician should explain the diagnosis, recommended procedure, benefits, material risks, alternatives including no surgery, and likely recovery in plain language. " +
      "Risk framing should avoid both minimization and overwhelming lists. Use absolute terms when possible, name the most relevant serious risks, and connect recommendations to the patient's goals and constraints. " +
      "Teach-back is essential: 'Just so I know I explained it clearly, can you tell me what you understand the options to be?' Practical barriers such as work, cost, caregiving, and recovery time are part of consent because they shape the patient's decision.",
  },
  {
    id: "surgery-open-disclosure",
    specialty: "surgery",
    category: "bad_news",
    tags: ["communication", "complication", "open-disclosure", "trust-repair"],
    technique: "Open Disclosure",
    title: "Open Disclosure After a Surgical Complication",
    content:
      "When a complication occurs, patients need honesty, accountability, and a repair plan. Open disclosure should include what happened, what is known and not known, what will be done now, and when the patient will receive updates. " +
      "Avoid defensive language, blame-shifting, or hiding behind jargon. An apology can acknowledge harm and distress without speculating beyond known facts: 'I am sorry this happened and that you are facing another operation.' " +
      "Trust is repaired by transparency plus action. Invite questions, expect anger, and return with updates even when there is no new answer.",
  },
  {
    id: "surgery-hernia-option-talk",
    specialty: "surgery",
    category: "preop",
    tags: ["communication", "hernia", "elective-surgery", "watchful-waiting", "option-talk", "teach-back"],
    technique: "Option Talk",
    title: "Elective Surgery: Option Talk Before Recommendation",
    content:
      "For elective surgery, patients often need help distinguishing 'reasonable' from 'required.' Start with option talk: name the viable choices, including watchful waiting when appropriate, then compare benefits, downsides, recovery, and warning signs that would change urgency. " +
      "Practical barriers such as work, caregiving, transport, and cost are part of the decision. Asking about them early prevents a technically correct recommendation from feeling unrealistic. " +
      "Teach-back should focus on the decision map: what the options are, what symptoms would prompt urgent care, and what the patient expects recovery to involve.",
  },
  {
    id: "surgery-bowel-obstruction-time-critical",
    specialty: "surgery",
    category: "acute_abdomen",
    tags: ["communication", "bowel-obstruction", "urgent-surgery", "family", "time-critical-consent", "ask-tell-ask"],
    technique: "Time-Critical Consent",
    title: "Acute Abdomen: Explain Time Pressure Without Panic",
    content:
      "When non-operative management may be changing to urgent surgery, families can interpret speed as either danger or past delay. Use Ask-Tell-Ask: ask what they understand, tell the specific change that prompted concern, then ask what questions remain. " +
      "Time-critical consent should name what is time-sensitive, what choices still exist, and what may happen if surgery is delayed. Avoid presenting urgency as pressure to sign; instead connect urgency to the patient's safety. " +
      "Family containment helps keep the patient centered. Acknowledge the family's fear, assign them useful roles, and return to the patient's voice whenever possible.",
  },
  {
    id: "surgery-amputation-values-honesty",
    specialty: "surgery",
    category: "vascular",
    tags: ["communication", "amputation", "diabetic-foot", "vascular", "values", "hope-with-honesty"],
    technique: "Values Elicitation",
    title: "Possible Amputation: Explore Independence Before Procedure Details",
    content:
      "The word amputation can represent loss of identity, work, mobility, sexuality, family role, and dignity. Before explaining technical details, give a warning shot and ask what the patient fears losing most. " +
      "Hope with honesty does not mean avoiding the possibility of limb loss. It means naming the concern clearly while also naming what the team can still protect: survival, pain control, rehabilitation, function, and patient-defined goals. " +
      "Values elicitation makes recommendations more humane: 'When you picture independence, what are the activities you most need us to fight for?'",
  },
  {
    id: "surgery-breast-cancer-choice",
    specialty: "surgery",
    category: "surg_onc",
    tags: ["communication", "breast-cancer", "surgical-oncology", "shared-decision-making", "body-image", "values"],
    technique: "Shared Decision-Making",
    title: "Breast Cancer Surgery: Structure Choices Around Values",
    content:
      "Cancer surgery choices can be overloaded by fear, statistics, family pressure, and body image concerns. Begin by checking what the patient has heard and what decision feels hardest. " +
      "Shared decision-making should compare medically reasonable options in plain language, then connect them to values: recurrence fear, recovery time, body image, radiation burden, family responsibilities, and desire for certainty. " +
      "Emotion naming helps patients think: 'It sounds like the information makes sense, but the decision still feels frightening.' This validates fear without taking the decision away.",
  },
  {
    id: "surgery-ostomy-body-image",
    specialty: "surgery",
    category: "postop",
    tags: ["communication", "ostomy", "postoperative", "body-image", "discharge-teaching", "teach-back"],
    technique: "Body Image Support",
    title: "New Ostomy: Dignity Before Skills Teaching",
    content:
      "A new ostomy can be experienced as grief, disgust, loss of control, or fear of rejection. If teaching begins before emotion is acknowledged, patients may appear resistant when they are actually overwhelmed. " +
      "Normalize the emotional reaction without minimizing it: 'Many people need time before they can look at the stoma. We can start with one small step.' Offer choices about pacing, who is present, and what task to try first. " +
      "Teach-back should be kind and practical. Ask the patient to show or explain one manageable step, then affirm progress and set a realistic next step.",
  },
  {
    id: "surgery-trauma-capacity-surrogate",
    specialty: "surgery",
    category: "surg_trauma",
    tags: ["communication", "trauma", "capacity", "surrogate", "urgent-operation", "plain-language"],
    technique: "Capacity Framing",
    title: "Trauma Surgery: Preserve Dignity During Urgent Capacity Assessment",
    content:
      "In trauma, urgency does not remove the need for clear communication. Use short, plain statements: what injury is suspected, why the operation may be lifesaving, and what decision is needed now. " +
      "Capacity framing should be transparent: the team is checking whether pain, shock, intoxication, or confusion prevents the patient from understanding and choosing. This protects the patient rather than punishing them. " +
      "When a surrogate is needed, align around the patient's values and the immediate threat. Keep speaking respectfully to the patient even if the legal decision-maker must answer.",
  },
  {
    id: "surgery-postop-pain-boundaries",
    specialty: "surgery",
    category: "pain",
    tags: ["communication", "postoperative-pain", "opioids", "boundary-setting", "shared-plan", "validation"],
    technique: "Pain Validation",
    title: "Postoperative Pain: Validate First, Then Set Safety Boundaries",
    content:
      "Patients requesting opioids may be reacting to prior undertreated pain, fear, or withdrawal from trust rather than manipulation. Start by validating pain and fear before discussing medication limits. " +
      "Boundary setting is more effective when framed as safety plus partnership: what the team can prescribe, why unlimited opioids are unsafe, what non-opioid and non-medication strategies are included, and what the patient should do if pain breaks through. " +
      "A shared plan should include expectations, warning signs, follow-up, and backup steps. Avoid stigmatizing labels such as 'drug-seeking' in patient-facing language.",
  },
  {
    id: "surgery-transplant-transparent-next-steps",
    specialty: "surgery",
    category: "transplant",
    tags: ["communication", "transplant", "listing", "committee-decision", "hope-with-honesty", "next-steps"],
    technique: "Transparency",
    title: "Transplant Listing Decisions: Transparency Without Abandonment",
    content:
      "Not being listed for transplant can feel like abandonment. Begin with a warning shot, state the decision clearly, and avoid hiding behind committee language without explanation. " +
      "Transparency means explaining the factors that led to the decision, which factors can change, and what support the team will provide. If the decision is conditional rather than final, say so plainly. " +
      "Hope should be specific: appointments, requirements, timelines, symptom care, and who will coordinate next steps. Families may be angry; acknowledge the emotion while returning to what can be done now.",
  },
  {
    id: "surgery-thyroid-voice-risk",
    specialty: "surgery",
    category: "consent",
    tags: ["communication", "thyroid-surgery", "voice-risk", "material-risk", "preference-check", "teach-back"],
    technique: "Risk Framing",
    title: "Thyroid Surgery: Material Risks Depend on the Patient's Life",
    content:
      "A risk that is statistically small can be materially large for a specific patient. Voice change after thyroid surgery matters differently to a teacher, singer, interpreter, or anyone whose identity depends on their voice. " +
      "Risk framing should include likelihood when available, seriousness, mitigation steps, alternatives, and what would happen if the risk occurred. Avoid saying 'rare' as a substitute for discussing meaning. " +
      "Check preferences explicitly: 'Because your voice is central to your work, I want to make sure we discuss this risk in enough detail.' Then use teach-back to confirm the patient understands the tradeoff.",
  },
  {
    id: "surgery-drain-discharge-teachback",
    specialty: "surgery",
    category: "discharge",
    tags: ["communication", "discharge", "drain-care", "caregiver", "teach-back", "safety-netting"],
    technique: "Caregiver Inclusion",
    title: "Surgical Discharge: Teach One Home Task at a Time",
    content:
      "Discharge with drains, wound care, or new restrictions can overwhelm patients and caregivers. Start by asking who will help at home and what they are most worried about doing wrong. " +
      "Teach one task at a time: measuring output, dressing care, medication timing, activity limits, and warning signs. After each task, use teach-back or show-back in a non-testing way: 'I want to check how clearly I explained this.' " +
      "Safety-netting should include specific red flags, who to call, after-hours instructions, and the next appointment. Caregivers need permission to ask practical questions without feeling incompetent.",
  },
  {
    id: "obgyn-urgent-induction-sdm",
    specialty: "obgyn",
    category: "consent",
    tags: ["communication", "preeclampsia", "birth-plan", "shared-decision-making"],
    technique: "Values Elicitation",
    title: "Obstetric Urgency While Preserving Choice",
    content:
      "Obstetric recommendations can feel coercive when a birth plan changes suddenly. Effective communication names both safety and loss: the clinician can be clear about medical urgency while acknowledging that the patient is losing an expected birth experience. " +
      "Values elicitation helps preserve agency: ask what mattered most in the original plan, then identify which values can still be honored within the safe plan, such as support person, mobility when feasible, pain preferences, explanation before interventions, and delayed cord or skin-to-skin when appropriate. " +
      "Use plain language for maternal and fetal risk. Avoid 'we have to' unless there is immediate emergency; instead say what is recommended, why, what choices remain, and what will be watched.",
  },
  {
    id: "obgyn-trauma-informed-exam",
    specialty: "obgyn",
    category: "sensitive",
    tags: ["communication", "trauma-informed", "pelvic-exam", "sexual-assault", "choice"],
    technique: "Trauma-Informed Exam",
    title: "Trauma-informed Pelvic Examination",
    content:
      "A trauma-informed exam prioritizes safety, choice, collaboration, trust, and empowerment. The patient does not need to disclose trauma details to deserve control over the exam. " +
      "Before the exam, explain why it is recommended, alternatives or deferral options when medically safe, who will be present, and what each step involves. Ask permission before changing topics and before touching. " +
      "Offer choices: examiner gender when possible, support person, drape positioning, mirror use, self-insertion of speculum when appropriate, stop signal, and the right to pause or end the exam. Avoid minimizing phrases such as 'this will only take a minute.'",
  },
  {
    id: "obgyn-pregnancy-loss-grief",
    specialty: "obgyn",
    category: "preg_loss",
    tags: ["communication", "pregnancy-loss", "miscarriage", "bad-news", "grief", "guilt"],
    technique: "Warning Shot",
    title: "Early Pregnancy Loss: Say the Loss Plainly and Reduce Guilt",
    content:
      "Pregnancy loss conversations require a warning shot, plain language, and silence. Avoid euphemisms that obscure the reality of the loss. A clear phrase is, 'I am so sorry. I do not see a heartbeat.' Then pause. " +
      "Many patients immediately search for blame. State directly that ordinary activity, stress, exercise, or sex did not cause the miscarriage unless there is a specific medical reason to say otherwise. " +
      "Management options should come after grief is acknowledged. If a partner asks practical questions quickly, answer briefly while returning to the patient's emotional experience.",
  },
  {
    id: "obgyn-ectopic-time-critical-consent",
    specialty: "obgyn",
    category: "obstetric_er",
    tags: ["communication", "ectopic-pregnancy", "urgent-treatment", "fertility", "time-critical-consent"],
    technique: "Time-Critical Consent",
    title: "Ectopic Pregnancy: Explain Urgency Without Coercion",
    content:
      "Patients with ectopic pregnancy may feel well enough to doubt urgency and may grieve the loss of a wanted pregnancy. Explain in plain language that the pregnancy cannot continue safely outside the uterus and that delay can become life-threatening. " +
      "Time-critical consent should include what is known, what uncertainty remains, what treatment options are being considered, and why the decision cannot wait indefinitely. Avoid framing urgency as pressure. " +
      "Fertility-sensitive counseling names the future concern directly: discuss what the team can do now to protect the patient's health and what follow-up will address future pregnancy planning.",
  },
  {
    id: "obgyn-gdm-shame-reduction",
    specialty: "obgyn",
    category: "prenatal",
    tags: ["communication", "gestational-diabetes", "prenatal", "shame", "teach-back", "collaborative-planning"],
    technique: "Stigma Reduction",
    title: "Gestational Diabetes: Replace Blame With a Realistic Plan",
    content:
      "Gestational diabetes can trigger guilt that the patient has harmed the baby. Begin by separating diagnosis from blame: this is a common pregnancy condition influenced by hormones and metabolism, not a moral failure. " +
      "Plans should fit the patient's actual food access, family culture, schedule, and stress. Ask what meals normally look like before giving advice. " +
      "Teach-back should be used respectfully for monitoring, follow-up, and when to call. The goal is confidence, not proving that the patient listened.",
  },
  {
    id: "obgyn-vbac-risk-framing",
    specialty: "obgyn",
    category: "labor",
    tags: ["communication", "vbac", "repeat-cesarean", "risk-framing", "shared-decision-making", "birth-values"],
    technique: "Risk Framing",
    title: "VBAC Counseling: Compare Options Around Safety and Birth Values",
    content:
      "VBAC counseling is a preference-sensitive decision when both trial of labor and repeat cesarean are reasonable options. Start by asking what the patient hopes for and what scares them most. " +
      "Risk framing should compare the options using consistent language: chance of successful vaginal birth, uterine rupture risk, surgical risks, recovery, future pregnancy implications, and what monitoring would occur during labor. " +
      "Avoid making the patient feel reckless for wanting a vaginal birth or fearful for choosing surgery. Shared decision-making respects both safety and the meaning of the birth experience.",
  },
  {
    id: "obgyn-fetal-anomaly-uncertainty",
    specialty: "obgyn",
    category: "prenatal",
    tags: ["communication", "fetal-anomaly", "ultrasound", "diagnostic-uncertainty", "next-step-planning"],
    technique: "Shared Uncertainty",
    title: "Possible Fetal Anomaly: Organize Uncertainty Into Next Steps",
    content:
      "When an ultrasound suggests a fetal anomaly, families may hear only catastrophe. Begin with what the scan suggests, what it does not yet prove, and why specialist follow-up is needed. " +
      "Use shared uncertainty rather than false reassurance: 'I cannot tell you the full meaning today, but I can tell you what we saw, what it may mean, and what test or specialist visit comes next.' " +
      "A concrete next-step plan reduces abandonment: referral timing, who will call, what questions the specialist can answer, and what symptoms or concerns should prompt contact sooner.",
  },
  {
    id: "obgyn-infertility-inclusive-language",
    specialty: "obgyn",
    category: "fertility",
    tags: ["communication", "infertility", "partner", "inclusive-language", "emotion", "shared-plan"],
    technique: "Inclusive Language",
    title: "Infertility Workup: Avoid Assigning Blame to One Partner",
    content:
      "Infertility carries grief, shame, and relationship stress. Use inclusive language from the start: 'When a couple has trouble conceiving, we evaluate both partners because many factors can contribute.' " +
      "Avoid implying that the patient is the problem because they are in the clinic. Ask about partner involvement, privacy, cultural or family pressure, and what the patient is afraid the evaluation will show. " +
      "A shared plan should outline initial tests, partner evaluation, timeline, and follow-up while validating the emotional weight of waiting and uncertainty.",
  },
  {
    id: "obgyn-contraception-coercion-confidentiality",
    specialty: "obgyn",
    category: "contraception",
    tags: ["communication", "contraception", "reproductive-coercion", "confidentiality", "safety", "permission"],
    technique: "Confidentiality Framing",
    title: "Contraception Counseling: Screen for Reproductive Coercion Safely",
    content:
      "When a patient hints that a partner controls contraception, privacy must come before detailed questioning. Explain confidentiality and its limits, including portal messages, insurance paperwork, pharmacy notifications, or shared devices when relevant. " +
      "Use permission-based language: 'Would it be okay if I asked a few safety questions I ask many patients?' This reduces shame and gives the patient control. " +
      "Offer discreet options and safety planning without forcing disclosure. Reproductive coercion screening should never increase danger by creating visible evidence the patient cannot control.",
  },
  {
    id: "obgyn-postpartum-hemorrhage-debrief",
    specialty: "obgyn",
    category: "postpartum",
    tags: ["communication", "postpartum-hemorrhage", "birth-trauma", "debrief", "emotion", "normalization"],
    technique: "Trauma Debrief",
    title: "Postpartum Hemorrhage Debrief: Explain What Happened and Name Trauma",
    content:
      "After an obstetric emergency, 'you and the baby are fine' can unintentionally erase fear. A trauma-informed debrief asks what the patient remembers, explains what happened in sequence, and checks what questions remain. " +
      "Name that the event may have been traumatic even when the medical outcome is good. Normalize symptoms such as replaying the event, crying, anger, numbness, or delayed bonding. " +
      "Offer follow-up and support. The goal is not to make the patient grateful; it is to help them integrate a frightening event and know when to seek help.",
  },
  {
    id: "obgyn-endometriosis-pain-validation",
    specialty: "obgyn",
    category: "gynecology",
    tags: ["communication", "endometriosis", "pelvic-pain", "dismissal", "bias-repair", "shared-plan"],
    technique: "Pain Validation",
    title: "Chronic Pelvic Pain: Repair Dismissal Before Recommendations",
    content:
      "Patients with chronic pelvic pain often have a history of being dismissed. Begin by validating that severe pain is real and deserves evaluation, even if prior tests were unrevealing. " +
      "Bias repair can be simple: 'I am sorry you were made to feel this was normal or exaggerated. I want to understand the pattern and make a plan.' " +
      "A stepwise plan should include what will be evaluated, symptom goals, follow-up timing, and how the patient can contact the team if pain escalates. Avoid implying that distress means the pain is psychological.",
  },
  {
    id: "obgyn-menopause-risk-framing",
    specialty: "obgyn",
    category: "menopause",
    tags: ["communication", "menopause", "hormone-therapy", "risk-framing", "shared-decision-making"],
    technique: "Risk Framing",
    title: "Menopause Counseling: Balance Symptom Relief and Treatment Concerns",
    content:
      "Menopause symptoms can affect sleep, work, relationships, mood, and sexual health. Avoid minimizing symptoms as 'just menopause.' Start with what the patient most wants to improve. " +
      "Hormone therapy concerns require balanced risk framing: discuss benefits, risks, alternatives, personal risk factors, route and duration considerations, and what follow-up will monitor. " +
      "Shared decision-making is appropriate because values differ: some patients prioritize avoiding medication, others prioritize sleep, sexual comfort, or function. Ask which outcome matters most before recommending.",
  },
  {
    id: "pediatrics-vaccine-hesitancy",
    specialty: "pediatrics",
    category: "peds_counsel",
    tags: ["communication", "vaccine", "parent", "risk-communication", "misinformation"],
    technique: "Elicit-Provide-Elicit",
    title: "Vaccine Hesitancy: Elicit, Provide, Elicit",
    content:
      "Vaccine-hesitant parents are often trying to protect their child, not defy care. A respectful approach starts by eliciting concerns: 'What have you heard that worries you most?' Affirm the protective intention before providing information. " +
      "Use the elicit-provide-elicit cycle: ask permission to share, give a concise tailored fact, then ask what the parent makes of it. Avoid flooding the parent with data or mocking online sources, which increases defensiveness. " +
      "Risk communication should compare the risk of vaccine side effects with the risk of preventable disease in concrete, non-alarming language. A strong clinician recommendation can be paired with openness: 'I recommend these vaccines today, and I want to answer every question you have.'",
  },
  {
    id: "pediatrics-adolescent-dual-track",
    specialty: "pediatrics",
    category: "peds_counsel",
    tags: ["communication", "adolescent", "asthma", "parent", "teach-back"],
    technique: "Dual-Track Communication",
    title: "Adolescent Visits: Speak to the Teen and Coach the Parent",
    content:
      "Adolescent chronic care requires two tracks: the teen's autonomy and the parent's safety concerns. If the clinician speaks only to the parent, the adolescent disengages; if the parent is ignored, safety planning may fail. " +
      "Start by addressing the teen directly and asking what gets in the way. Normalize barriers without excusing unsafe patterns. Invite the parent to add observations after the teen has spoken. " +
      "For action plans, use collaborative language and teach-back from the teen: 'Walk me through what you would do before practice if symptoms start.' Parent coaching should focus on support cues rather than surveillance or punishment.",
  },
  {
    id: "pediatrics-infant-fever-plain-urgency",
    specialty: "pediatrics",
    category: "peds_acute",
    tags: ["communication", "infant-fever", "parents", "urgent-evaluation", "plain-language", "safety-netting"],
    technique: "Plain Language",
    title: "Young Infant Fever: Explain Urgency Without Panic",
    content:
      "Parents may see a young infant with fever who still looks well and wonder why tests are needed. Explain that very young babies can become seriously ill before showing obvious signs, so the team evaluates carefully even when the baby looks okay. " +
      "Use plain language for each test: what it checks, how discomfort will be reduced, and when results or next updates are expected. Avoid fear-based persuasion. " +
      "Safety-netting should include what changes the team is watching for, who will update the parents, and what would happen if tests are reassuring or concerning.",
  },
  {
    id: "pediatrics-newborn-jaundice-feeding",
    specialty: "pediatrics",
    category: "neonatal",
    tags: ["communication", "newborn", "jaundice", "breastfeeding", "guilt", "teach-back"],
    technique: "Lactation-Sensitive Counseling",
    title: "Newborn Jaundice: Support Feeding Without Increasing Guilt",
    content:
      "Newborn jaundice and early weight loss can make parents feel they are failing the baby, especially during breastfeeding. Start by normalizing how hard the first days can be and separating support from blame. " +
      "Explain jaundice and feeding goals in simple terms: hydration, stooling, bilirubin checks when needed, and weight trend. If supplementation or lactation support is discussed, frame it as a temporary tool or support, not a verdict on the parent. " +
      "Teach-back should cover the feeding plan, signs of dehydration or worsening jaundice, and follow-up timing.",
  },
  {
    id: "pediatrics-development-strengths",
    specialty: "pediatrics",
    category: "development",
    tags: ["communication", "developmental-delay", "autism", "screening", "stigma", "strength-based"],
    technique: "Strength-Based Framing",
    title: "Developmental Concerns: Pair Early Support With Child Strengths",
    content:
      "Developmental screening can sound like labeling or judgment. Begin with what caregivers have noticed and what the child does well before naming concerns. " +
      "Ask-Tell-Ask helps reduce defensiveness: ask what the caregiver has observed, tell what milestones or behaviors prompted concern, then ask how that information lands. " +
      "Frame early intervention as support that can open options, not as a permanent label. Give a concrete next step and timeline so families do not feel dropped into uncertainty.",
  },
  {
    id: "pediatrics-adhd-shared-decision",
    specialty: "pediatrics",
    category: "development",
    tags: ["communication", "adhd", "school", "medication", "stigma", "shared-decision-making"],
    technique: "Shared Decision-Making",
    title: "ADHD Treatment: Discuss Medication as One Option, Not a Verdict",
    content:
      "Families may hear ADHD medication as proof that the child is broken or that the school is forcing a decision. Reduce stigma by explaining evaluation, impairment, strengths, behavioral supports, school strategies, and medication as parts of a menu. " +
      "Ask what the parent fears medication might change and what problems they most want to improve. This keeps the conversation centered on function and values. " +
      "Parent-teacher alignment should use specific observations rather than labels. A shared plan can include rating scales, school communication, follow-up, and a trial only if the family is ready.",
  },
  {
    id: "pediatrics-teen-confidentiality-vaping",
    specialty: "pediatrics",
    category: "adolescent",
    tags: ["communication", "adolescent", "confidentiality", "vaping", "harm-reduction", "private-time"],
    technique: "Confidentiality Framing",
    title: "Teen Visits: Explain Confidentiality Before Sensitive Questions",
    content:
      "Adolescents disclose more when confidentiality is explained before sensitive topics. Name routine private time and its limits: safety, abuse, or serious risk may need help from others. " +
      "For vaping or substance use, avoid lectures that trigger denial. Use curiosity, normalize discussion, assess patterns and motivations, and offer harm reduction and quitting support. " +
      "When parents are present, frame private time as standard care for all teens rather than a response to suspected behavior.",
  },
  {
    id: "pediatrics-weight-stigma-family-plan",
    specialty: "pediatrics",
    category: "peds_chronic",
    tags: ["communication", "pediatric-weight", "weight-stigma", "family", "lifestyle", "motivation"],
    technique: "Weight Stigma Repair",
    title: "Pediatric Weight Conversations: Protect the Child's Dignity",
    content:
      "Children who have been teased about weight may experience medical conversations as more shame. Ask permission before discussing weight, focus on health indicators and strength, and avoid making the child the family project. " +
      "Family-centered planning uses routines everyone can change: drinks, sleep, meals, activity, screen time, and follow-up. Avoid blaming one child for household patterns. " +
      "Motivational interviewing can explore what the family is already doing and what small change feels realistic this week.",
  },
  {
    id: "pediatrics-type1-diabetes-chunking",
    specialty: "pediatrics",
    category: "peds_chronic",
    tags: ["communication", "type-1-diabetes", "new-diagnosis", "family-teaching", "emotion", "teach-back"],
    technique: "Chunk-and-Check",
    title: "New Type 1 Diabetes: Teach in Small Chunks Under Emotional Load",
    content:
      "A new type 1 diabetes diagnosis overwhelms children and parents with grief, fear, and technical tasks. Name the emotional shock before teaching: 'This is a lot, and we will teach it one step at a time.' " +
      "Chunk-and-check is essential for insulin, glucose checks, hypoglycemia response, school planning, and who to call. Teach one task, pause, ask what questions came up, then use teach-back or show-back. " +
      "Include the child developmentally without making them solely responsible. Parents need reassurance that mastery will grow with practice.",
  },
  {
    id: "pediatrics-safeguarding-neutral-framing",
    specialty: "pediatrics",
    category: "peds_safety",
    tags: ["communication", "child-safety", "bruising", "safeguarding", "mandated-reporting", "caregiver"],
    technique: "Neutral Framing",
    title: "Child Safety Concerns: Be Clear, Neutral, and Safety-focused",
    content:
      "When bruising or injury patterns raise safety concerns, caregivers may feel accused. Use neutral framing: the team's job is to understand injuries and keep the child safe, so certain questions and resources are required. " +
      "Avoid promising outcomes you cannot control. Explain what will happen next, who may be involved, and why, while keeping the child at the center. " +
      "Caregiver containment means acknowledging fear and anger without abandoning clarity. Defensive reactions should not lead to vague communication.",
  },
  {
    id: "pediatrics-functional-abdominal-pain",
    specialty: "pediatrics",
    category: "peds_chronic",
    tags: ["communication", "abdominal-pain", "school-avoidance", "biopsychosocial", "validation", "collaborative-plan"],
    technique: "Biopsychosocial Framing",
    title: "Chronic Abdominal Pain: Validate Real Pain With a Brain-Gut Plan",
    content:
      "When tests are reassuring, families may hear 'nothing is wrong' or 'the child is faking.' Start by validating that the pain is real and common, even when dangerous causes are less likely. " +
      "A biopsychosocial explanation connects gut sensitivity, stress, sleep, eating patterns, and school without blaming the child. Use language like, 'The pain is real, and stress can turn up the volume.' " +
      "A collaborative plan should include symptom strategies, school attendance supports, follow-up, and clear red flags that would prompt reassessment.",
  },
  {
    id: "pediatrics-food-allergy-action-plan",
    specialty: "pediatrics",
    category: "peds_safety",
    tags: ["communication", "food-allergy", "epinephrine", "daycare", "safety-netting", "teach-back"],
    technique: "Parent Coaching",
    title: "Food Allergy: Coach Parents Through Real-world Safety Plans",
    content:
      "Food allergy counseling must balance safety with participation in normal childhood activities. Parents often need scripts and concrete steps for school, daycare, relatives, and parties. " +
      "Create an action plan: avoidance steps, symptom recognition, epinephrine use, emergency response, and communication with caregivers. Use show-back or teach-back for epinephrine steps. " +
      "Safety-netting should reduce isolation rather than amplify fear. Help parents identify reasonable precautions and how the child can still be included.",
  },
  {
    id: "family-hypertension-context",
    specialty: "family",
    category: "chronic_mgmt",
    tags: ["communication", "hypertension", "social-context", "collaborative-planning"],
    technique: "Collaborative Planning",
    title: "Family Medicine Chronic Care in Social Context",
    content:
      "Family medicine chronic care often happens in the context of work stress, caregiving, transportation barriers, food access, and limited time. Generic lifestyle advice fails when it ignores the patient's actual week. " +
      "Collaborative planning starts with curiosity: 'What does a normal day look like?' and 'What change feels possible this week?' Reflect effort before proposing change. " +
      "Small, specific, patient-chosen actions are more durable than ideal plans. Examples include one medication cue, one lower-salt substitution, walking during an existing routine, or arranging follow-up around work constraints.",
  },
  {
    id: "family-sti-stigma-safe",
    specialty: "family",
    category: "sensitive",
    tags: ["communication", "sti", "confidentiality", "stigma", "sexual-health"],
    technique: "Stigma-Safe Language",
    title: "STI Results: Confidentiality and Stigma-safe Language",
    content:
      "Sensitive sexual health conversations require neutral, matter-of-fact language. Avoid implying blame or assumptions about partners, identity, or behavior. Use phrases such as 'This is common and treatable' and 'My role is to help you take care of it safely.' " +
      "Confidentiality should be explained before details when the patient is worried: who can access the record, what billing or portal limitations may exist, and what choices are available. Do not overpromise privacy if system constraints exist. " +
      "Ask permission before discussing partner notification, treatment logistics, or sexual practices. Permission reduces shame and improves disclosure.",
  },
  {
    id: "family-low-back-pain-expectations",
    specialty: "family",
    category: "pain",
    tags: ["communication", "low-back-pain", "imaging", "expectations", "pain-validation", "safety-netting"],
    technique: "Pain Validation",
    title: "Low Back Pain: Validate Pain Before Explaining Why Imaging Can Wait",
    content:
      "When patients request imaging for acute low back pain, refusal without validation sounds dismissive. Start by acknowledging that the pain is real and disruptive, then explain what the exam suggests and what red flags would change the plan. " +
      "Expectation setting should be concrete: expected recovery course, activity guidance, symptom management, follow-up timing, and warning signs such as weakness, bladder or bowel symptoms, fever, or major trauma. " +
      "A useful frame is, 'My goal is not to ignore the pain; it is to choose the test or treatment that helps you most and avoids harm.'",
  },
  {
    id: "family-colon-screening-shared-uncertainty",
    specialty: "family",
    category: "preventive",
    tags: ["communication", "colon-cancer-screening", "positive-fit", "colonoscopy", "uncertainty", "barriers"],
    technique: "Shared Uncertainty",
    title: "Positive FIT: Organize Cancer Fear Into the Next Step",
    content:
      "A positive stool screening test often makes patients hear 'cancer' even when the result is not diagnostic. Separate what the test means from what it does not mean: it found blood or a marker that needs evaluation; it does not prove cancer. " +
      "Use plain language to explain why colonoscopy is the next step and what practical barriers may get in the way: prep, transportation, time off work, fear of sedation, or cost. " +
      "Barrier planning is part of preventive care. A patient is more likely to complete follow-up when logistics are named as legitimate medical concerns.",
  },
  {
    id: "family-adult-vaccine-epe",
    specialty: "family",
    category: "preventive",
    tags: ["communication", "adult-vaccines", "misinformation", "risk-communication", "elicit-provide-elicit"],
    technique: "Elicit-Provide-Elicit",
    title: "Adult Vaccine Hesitancy: Respect Questions Before Recommending",
    content:
      "Adults with vaccine concerns often want respect more than a debate. Elicit what they have heard and what worries them most, affirm the protective intention, then ask permission to share a concise recommendation. " +
      "Risk communication should compare disease risk, vaccine benefits, and side effects in concrete language. Avoid flooding the patient with facts or mocking online sources. " +
      "End by eliciting the patient's response: 'What do you make of that?' This keeps the conversation collaborative rather than corrective.",
  },
  {
    id: "family-smoking-mi-relapse",
    specialty: "family",
    category: "substance",
    tags: ["communication", "smoking", "cessation", "motivational-interviewing", "relapse", "stress"],
    technique: "Motivational Interviewing",
    title: "Smoking Cessation: Explore Ambivalence and Treat Relapse as Data",
    content:
      "Patients who smoke usually know the health risks. Repeating risks before understanding function can increase shame and resistance. Ask what smoking does for the patient and what they dislike about it. " +
      "Motivational interviewing supports autonomy: reflect ambivalence, affirm prior quit attempts, and ask what would make a small next step realistic. " +
      "Relapse normalization matters. A prior quit attempt is evidence of effort and information about triggers, not proof that change is impossible.",
  },
  {
    id: "family-dementia-driving-safety",
    specialty: "family",
    category: "caregiver",
    tags: ["communication", "dementia", "driving", "caregiver", "safety", "family-mediation"],
    technique: "Safety Framing",
    title: "Dementia and Driving: Preserve Dignity While Discussing Safety",
    content:
      "Driving is often tied to identity, autonomy, and adult status. A driving safety conversation should begin by asking what driving represents and what losing it would affect. " +
      "Family mediation keeps the patient addressed directly while acknowledging caregiver fear. Avoid making the caregiver the enforcer in the room. " +
      "Safety framing is strongest when paired with alternatives: rides, family schedules, community transport, driving evaluation when appropriate, and a plan for reassessment.",
  },
  {
    id: "family-depression-somatic-stigma",
    specialty: "family",
    category: "depression",
    tags: ["communication", "depression", "somatic-symptoms", "stigma", "confidentiality", "primary-care"],
    technique: "Normalize Emotion",
    title: "Primary Care Depression: Connect Body Symptoms Without Stigma",
    content:
      "Depression in primary care may present as fatigue, pain, headaches, sleep problems, or low energy. Patients may resist mental health labels because of stigma or employment concerns. " +
      "Normalize the connection: mood, sleep, stress, and body symptoms influence each other, and treating one can help the others. Explain confidentiality before asking deeper questions when the patient is worried. " +
      "Collaborative planning can include medical evaluation, counseling options, medication discussion when appropriate, sleep steps, follow-up, and crisis safety questions without making the patient feel weak.",
  },
  {
    id: "family-refugee-interpreter-trust",
    specialty: "family",
    category: "care_access",
    tags: ["communication", "refugee-health", "interpreter", "trust", "confidentiality", "medication-reconciliation"],
    technique: "Interpreter Best Practice",
    title: "New Refugee Visit: Use Interpreters to Build Trust, Not Distance",
    content:
      "Interpreter-mediated visits work best when clinicians speak directly to the patient, use first person, pause often, and check understanding. Avoid side conversations with the interpreter that exclude the patient. " +
      "Trust concerns may include immigration, cost, prior trauma, unfamiliar systems, or fear of records. Explain confidentiality and clinic roles in plain language. " +
      "Medication reconciliation should respect medicines from other countries: ask what each medicine is for, how it is taken, what access remains, and what the patient worries will happen if changes are made.",
  },
  {
    id: "family-alcohol-nonjudgmental-feedback",
    specialty: "family",
    category: "substance",
    tags: ["communication", "alcohol", "screening", "motivational-interviewing", "liver-enzymes", "readiness"],
    technique: "Nonjudgmental Feedback",
    title: "Alcohol Screening: Share Health Concerns Without Labeling",
    content:
      "Alcohol conversations can trigger defensiveness if the clinician starts with labels. Ask permission to discuss the screening result or lab concern, then give neutral feedback: what was found and why it matters medically. " +
      "Motivational interviewing emphasizes curiosity over confrontation. Reflect both sides: alcohol may help with stress or social connection, and there may also be health, sleep, relationship, or work consequences. " +
      "A readiness ruler can invite movement without pressure: 'On a scale from 0 to 10, how ready would you be to try any change?' Follow by asking why that number and what would move it one point.",
  },
  {
    id: "family-caregiver-burnout-validation",
    specialty: "family",
    category: "caregiver",
    tags: ["communication", "caregiver-burnout", "dementia", "family", "resources", "boundaries"],
    technique: "Caregiver Validation",
    title: "Caregiver Burnout: Validate Before Offering Resources",
    content:
      "Caregivers may present for their own health while believing they do not deserve time. When distress surfaces, validate the burden before problem-solving. " +
      "Resource lists can feel like homework if offered too quickly. Ask what is most urgent this week: sleep, respite, finances, safety, paperwork, family conflict, or medical tasks. " +
      "Boundary setting can be framed as sustaining care rather than selfishness. A small concrete next step is often more useful than a comprehensive plan.",
  },
  {
    id: "family-gender-affirming-trust",
    specialty: "family",
    category: "sensitive",
    tags: ["communication", "gender-affirming-care", "inclusive-language", "medical-mistrust", "shared-planning"],
    technique: "Inclusive Language",
    title: "Gender-affirming Primary Care: Respect Comes Before Details",
    content:
      "Patients who have experienced misgendering may test whether the clinic is safe before sharing goals. Begin with name, pronouns, and what the patient wants from the visit. " +
      "If corrected, apologize briefly, use the correct language, and move on without making the patient manage the clinician's discomfort. Avoid assumptions about anatomy, partners, or transition goals. " +
      "Shared planning asks what gender-affirming care means to the patient, what information they want today, and what follow-up or referrals would feel supportive.",
  },
  {
    id: "neurology-diagnostic-uncertainty",
    specialty: "neurology",
    category: "bad_news",
    tags: ["communication", "multiple-sclerosis", "diagnostic-uncertainty", "ask-tell-ask"],
    technique: "Shared Uncertainty",
    title: "Neurology: Shared Uncertainty Without False Reassurance",
    content:
      "Neurologic diagnoses often unfold over time through history, imaging, labs, and clinical course. Patients may already have read frightening possibilities. False reassurance damages trust; unstructured uncertainty increases fear. " +
      "Use Ask-Tell-Ask: ask what the patient understands and fears, tell what is known and not yet known in plain language, then ask what questions or worries remain. " +
      "Hope with honesty means naming the next steps and the range of possible outcomes without promising a benign result. A helpful phrase is: 'I cannot give the final label today, but I can tell you what we are concerned about, what would make it more or less likely, and what we will do next.'",
  },
  {
    id: "neurology-supported-communication",
    specialty: "neurology",
    category: "family_mtg",
    tags: ["communication", "stroke", "aphasia", "family-coaching", "supported-communication"],
    technique: "Supported Communication",
    title: "Supported Communication for Aphasia",
    content:
      "Aphasia is a language disorder, not a loss of personhood or intelligence. Clinicians should speak to the patient directly, use adult tone, reduce speed, ask one question at a time, and allow extra response time. " +
      "Supported communication tools include yes/no boards, writing key words, gestures, pictures, and verifying understanding. Avoid pretending to understand unclear speech; instead confirm respectfully. " +
      "Family members often answer from love and anxiety. Coach them gently: 'I can see you want to help. Let's give him a little extra time first, and then I may ask you to add anything we missed.'",
  },
  {
    id: "neurology-first-seizure-driving",
    specialty: "neurology",
    category: "seizure",
    tags: ["communication", "first-seizure", "driving", "safety", "uncertainty"],
    technique: "Safety Framing",
    title: "First Seizure: Safety, Driving, and Uncertainty",
    content:
      "A first seizure conversation often combines fear, uncertainty, and immediate life disruption. Start by asking what the patient remembers, what they have been told, and what worries them most: recurrence, work, school, driving, stigma, or independence. " +
      "Safety framing works best when it is concrete and nonpunitive. Explain that temporary activity limits are meant to protect the patient and others while the team clarifies risk; avoid implying blame or permanent loss of identity. " +
      "Driving rules vary by jurisdiction, so describe the need to check local requirements, document the plan, and revisit restrictions as more information becomes available. Use teach-back for safety steps and ask about practical barriers such as transportation, employment, childcare, and follow-up.",
  },
  {
    id: "neurology-migraine-imaging-expectations",
    specialty: "neurology",
    category: "headache",
    tags: ["communication", "migraine", "headache", "imaging", "expectation-setting", "pain-validation"],
    technique: "Pain Validation",
    title: "Chronic Migraine: Validate Pain and Set Imaging Expectations",
    content:
      "Patients with chronic migraine may feel dismissed when imaging is not recommended or when exams are normal. Begin by validating that migraine pain is real, disabling, and worthy of care even when scans do not show a visible injury. " +
      "Expectation setting should separate two questions: whether the symptoms fit a migraine pattern, and whether there are warning signs that make imaging useful. Explain the reasoning in plain language and invite the patient to name the feared diagnosis behind the MRI request. " +
      "Close with safety-netting: what changes should prompt urgent reassessment, what improvement would look like, and how the patient can reach the team if symptoms evolve.",
  },
  {
    id: "neurology-parkinson-hope-honesty",
    specialty: "neurology",
    category: "movement",
    tags: ["communication", "parkinson-disease", "diagnosis", "care-partner", "hope-with-honesty"],
    technique: "Hope with Honesty",
    title: "Parkinson Disease: Honest Diagnosis with Care Partner Inclusion",
    content:
      "A new Parkinson disease diagnosis can sound like a single fixed future. Use Ask-Tell-Ask to learn what the patient and care partner already know, then give the diagnosis in a small, clear chunk without euphemism. " +
      "Hope with honesty means naming that Parkinson disease is chronic and variable while also emphasizing that function, goals, and quality of life remain central parts of care. Avoid overloading the first visit with every possible complication. " +
      "Invite the care partner to share observations, but keep the patient as the primary speaker. Ask what daily activities matter most, what fears are immediate, and what information they want today versus at the next visit.",
  },
  {
    id: "neurology-als-warning-shot",
    specialty: "neurology",
    category: "neuromuscular",
    tags: ["communication", "als", "progressive-weakness", "bad-news", "warning-shot", "uncertainty"],
    technique: "Warning Shot",
    title: "Possible ALS: Warning Shot Before Life-Changing Information",
    content:
      "When ALS is possible but not fully confirmed, the conversation must balance seriousness with diagnostic uncertainty. Give a warning shot before naming the concern, such as: 'I am worried we may be dealing with a serious nerve and muscle condition.' " +
      "Pause after difficult information and respond to emotion before moving into tests or referrals. Patients may hear only the most frightening word; check what they understood and what they are imagining. " +
      "Shared uncertainty should not sound evasive. Be explicit about what findings raise concern, what is still being evaluated, and when the next conversation will happen. Hope can focus on support, symptom relief, planning, and not being abandoned.",
  },
  {
    id: "neurology-mci-biomarker-values",
    specialty: "neurology",
    category: "cognitive",
    tags: ["communication", "mild-cognitive-impairment", "biomarkers", "family", "values"],
    technique: "Values Elicitation",
    title: "Mild Cognitive Impairment: Values Before Biomarker Testing",
    content:
      "Biomarker discussions for memory concerns can carry anxiety about identity, independence, finances, and family roles. First clarify what the patient hopes testing would answer and what information they may not want to know. " +
      "Values elicitation makes the decision more than a test menu. Ask how the result might affect planning, relationships, driving, work, insurance concerns, and the patient's sense of self. " +
      "Family members can help with history and planning, but confidentiality and patient preference still matter. Summarize the options, uncertainties, possible emotional impact, and follow-up plan in language the patient can repeat back.",
  },
  {
    id: "neurology-fnd-validation-mechanism",
    specialty: "neurology",
    category: "diagnostic",
    tags: ["communication", "functional-neurologic-disorder", "validation", "stigma", "mechanism"],
    technique: "Validation",
    title: "Functional Neurologic Disorder: Validate Symptoms and Explain Mechanism",
    content:
      "Functional neurologic disorder explanations can unintentionally sound like 'nothing is wrong' if the clinician begins with normal tests. Start by validating that the symptoms are real, involuntary, and commonly seen in neurology. " +
      "Mechanism explanations should use accessible analogies: the nervous system's signaling or software is not working reliably even when structural hardware tests are reassuring. Avoid framing the condition as fake, attention-seeking, or simply stress. " +
      "Stigma reduction includes naming that the diagnosis is made by positive clinical features, not by exclusion alone. Ask the patient what explanation they have heard before and what part feels hard to accept.",
  },
  {
    id: "neurology-tia-risk-framing",
    specialty: "neurology",
    category: "stroke",
    tags: ["communication", "tia", "stroke-prevention", "risk-framing", "teach-back", "safety-netting"],
    technique: "Risk Framing",
    title: "TIA: Risk Framing Without Panic",
    content:
      "After transient neurologic symptoms, patients may feel fine and underestimate urgency, or they may fear an inevitable stroke. Risk framing should make the situation serious and actionable without exaggeration. " +
      "Explain TIA as a warning event: symptoms resolved, but the episode tells the team to reduce future stroke risk. Use absolute language cautiously and focus on what the plan is meant to prevent. " +
      "Teach-back is essential because prevention plans can be multi-step. Ask the patient to repeat the warning symptoms, medication or follow-up plan as appropriate, and when to seek emergency help if symptoms return.",
  },
  {
    id: "neurology-concussion-graded-return",
    specialty: "neurology",
    category: "neuro_rehab",
    tags: ["communication", "concussion", "return-to-school", "family-coaching", "expectation-setting"],
    technique: "Expectation Setting",
    title: "Persistent Concussion Symptoms: Graded Return and Family Coaching",
    content:
      "Persistent concussion symptoms can frustrate families when recovery is slower than expected. Validate the symptoms and explain that recovery often requires balancing activity, rest, school demands, sleep, mood, and gradual conditioning. " +
      "Expectation setting should avoid both total restriction and pressure to push through symptoms. Describe a graded return plan with checkpoints, symptom monitoring, and coordination with school or athletics when relevant. " +
      "Family coaching helps reduce conflict: ask what the student misses most, what parents fear most, and which accommodations feel realistic this week. End with a shared plan and clear reasons to re-contact the team.",
  },
  {
    id: "neurology-huntington-nondirective",
    specialty: "neurology",
    category: "genetic",
    tags: ["communication", "huntington-disease", "genetic-testing", "family-implications", "non-directive-counseling"],
    technique: "Non-directive Counseling",
    title: "Huntington Testing: Non-directive Counseling and Family Implications",
    content:
      "Predictive genetic testing for Huntington disease can affect identity, relationships, reproductive planning, insurance concerns, and relatives who may or may not want information. The clinician's role is to support an informed choice, not steer the patient toward testing or avoiding testing. " +
      "Non-directive counseling explores motivations, timing, support, possible results, and how the patient would use the information. Ask who else could be affected and whether the patient has a safe person to talk with after results. " +
      "Normalize ambivalence and slow the decision down when needed. Clarify confidentiality, family implications, and referral pathways for genetic counseling or mental health support without making the patient feel abandoned.",
  },
  {
    id: "neurology-myasthenia-fluctuation",
    specialty: "neurology",
    category: "neuromuscular",
    tags: ["communication", "myasthenia-gravis", "fluctuating-symptoms", "plain-language", "safety-netting"],
    technique: "Plain Language",
    title: "Myasthenia Gravis: Explain Fluctuating Symptoms in Plain Language",
    content:
      "Myasthenia gravis can be confusing because weakness may fluctuate and the patient may look well during part of the visit. Validate the lived experience before explaining the mechanism. " +
      "Plain language can describe the condition as a communication problem between nerves and muscles that can worsen with repeated use or fatigue. Avoid jargon unless the patient asks for it, and check for understanding frequently. " +
      "Safety-netting should include what symptom changes require urgent contact or emergency evaluation, while also asking about work, caregiving, transportation, and fears about being believed.",
  },
  {
    id: "palliative-goals-of-care",
    specialty: "palliative",
    category: "family_mtg",
    tags: ["communication", "goals-of-care", "serious-illness", "values", "nurse"],
    technique: "Values-Based Goals of Care",
    title: "Goals of Care: Values Before Decisions",
    content:
      "Serious illness conversations should not begin with code status or treatment menus. Start by understanding the patient's values, hopes, worries, acceptable quality of life, and what they know about the illness. " +
      "Ask-Tell-Ask structures information: ask permission and baseline understanding, tell information in a small chunk, then ask what the patient heard or how it lands. " +
      "NURSE statements respond to emotion: Name, Understand, Respect, Support, Explore. Examples include 'I can see how much you love him' and 'Tell me what you are hoping the next treatment can give you.' Values can then guide recommendations.",
  },
  {
    id: "palliative-family-conflict",
    specialty: "palliative",
    category: "bad_news",
    tags: ["communication", "dnr", "advanced-dementia", "family-conflict", "values"],
    technique: "Family Meeting Structure",
    title: "Family Conflict: Align Around the Patient's Values",
    content:
      "When families disagree, the clinician's role is not to pick a side but to re-center the patient. Begin with introductions, purpose, what the family understands, and what the patient was like before illness. " +
      "Conflict often softens when the question changes from 'What do you want us to do?' to 'What would she say matters most if she could speak now?' " +
      "Use emotion naming and validation for guilt, distance, or fear. Clarify that comfort-focused care is active care, not abandonment. Summarize areas of agreement before discussing orders such as DNR.",
  },
  {
    id: "palliative-hospice-transition",
    specialty: "palliative",
    category: "hospice",
    tags: ["communication", "hospice", "advanced-heart-failure", "transition", "home-support"],
    technique: "Normalize Palliative Care",
    title: "Hospice Transition: Extra Support, Not Abandonment",
    content:
      "When hospice is introduced late or abruptly, families may hear it as the team giving up. Begin by asking what the patient and family have heard about hospice and what worries the word brings up. " +
      "Normalize hospice as a layer of support for comfort, planning, and staying where the patient wants to be when disease-directed options no longer match the patient's goals. Avoid framing it as 'nothing more can be done.' " +
      "Hope with honesty can shift from cure to concrete hopes: time at home, fewer crises, less fear, family presence, and clear help after hours. Practical planning should include who will be called, what support is available, and what matters most this week.",
  },
  {
    id: "palliative-cancer-pain-opioid-worries",
    specialty: "palliative",
    category: "symptom_pall",
    tags: ["communication", "cancer-pain", "opioid-worries", "stigma", "teach-back"],
    technique: "Risk-Benefit Framing",
    title: "Cancer Pain: Validate Opioid Worries Without Shaming",
    content:
      "Pain conversations can carry stigma, family history, fear of sedation, and fear that stronger medicine means death is near. Start by validating both the pain and the worry about treatment. " +
      "Risk-benefit framing should be individualized and respectful: ask what the patient has seen or heard, explain the goal of comfort and function in plain language, and avoid moralizing language such as 'drug seeking' or 'being difficult.' " +
      "Teach-back helps uncover hidden fears. Ask the patient to describe what they understand the plan is meant to do, what side effects or safety concerns they would watch for, and who they would contact if pain or worry increases.",
  },
  {
    id: "palliative-prognosis-range",
    specialty: "palliative",
    category: "prognosis",
    tags: ["communication", "prognosis", "serious-illness", "hope", "silence"],
    technique: "Prognosis as Range",
    title: "Prognosis: Ask Permission, Give a Range, Allow Silence",
    content:
      "When a patient asks how much time remains, first check what kind of information they want and whether anyone present should hear it. Some patients want numbers, some want what to expect, and some want both. " +
      "Give prognosis as a range and acknowledge uncertainty without hiding the serious reality. Pair the estimate with why the information matters: planning, priorities, family time, and avoiding unwanted burdens. " +
      "Silence after prognostic information is not empty time. Watch emotion, name it gently, and ask what the patient is thinking about now before moving to next steps.",
  },
  {
    id: "palliative-dialysis-advance-care",
    specialty: "palliative",
    category: "advance_care",
    tags: ["communication", "advance-care-planning", "dialysis", "frailty", "shared-decision-making"],
    technique: "Best-Case/Worst-Case",
    title: "Dialysis Decisions: Compare Outcomes Against Values",
    content:
      "Advance care planning for dialysis should not start as a yes/no consent form. Begin with the patient's understanding, fears, acceptable quality of life, and what independence or time at home means. " +
      "Best-case, worst-case, and most-likely framing can help families compare paths without pretending certainty. Describe outcomes in functional terms the patient can evaluate: clinic time, hospital time, fatigue, symptom burden, and support needs. " +
      "Shared decision-making includes family voices without letting them erase the patient. Summarize the patient's values before making or inviting a recommendation.",
  },
  {
    id: "palliative-terminal-delirium-family",
    specialty: "palliative",
    category: "symptom_pall",
    tags: ["communication", "terminal-delirium", "family-coaching", "end-of-life", "plain-language"],
    technique: "Family Coaching",
    title: "Terminal Delirium: Explain Changes and Give Family a Role",
    content:
      "Terminal delirium can be frightening because families may interpret restlessness, confusion, or changed speech as uncontrolled suffering or neglect. Start by naming what the family is seeing and the fear underneath it. " +
      "Plain language can explain that the brain and body are changing near the end of life; avoid implying the family caused it or that nothing can be done. Keep the explanation short and repeatable. " +
      "Family coaching gives relatives a role: calm voice, familiar music, gentle orientation, reducing stimulation, and telling the team what seems comforting or distressing. Avoid detailed medication instruction in educational simulation prompts.",
  },
  {
    id: "palliative-dyspnea-caregiver-coaching",
    specialty: "palliative",
    category: "symptom_pall",
    tags: ["communication", "dyspnea", "copd", "caregiver-coaching", "safety-framing"],
    technique: "Caregiver Coaching",
    title: "Breathlessness: Coach the Family Through Fear",
    content:
      "Breathlessness is emotionally contagious: the patient's fear can amplify the caregiver's fear, and the caregiver's panic can worsen the patient's distress. Validate that the episode looks frightening before giving instructions. " +
      "Caregiver coaching should use short, concrete steps and a calm tone. Ask what the family already does during episodes, what helps, and what makes panic worse. " +
      "Safety framing clarifies when to call the clinical team or emergency services without making every breathless episode feel like failure. End by asking both patient and caregiver to rehearse the first next step.",
  },
  {
    id: "palliative-spiritual-distress-meaning",
    specialty: "palliative",
    category: "spiritual",
    tags: ["communication", "spiritual-distress", "meaning", "existential-distress", "presence"],
    technique: "Presence",
    title: "Spiritual Distress: Stay Present Before Solving",
    content:
      "Existential or spiritual distress may sound like hopelessness, anger, guilt, burden, or questions about meaning. Clinicians can respond without pretending to have answers. " +
      "Presence means slowing down, reflecting the weight of the statement, and asking what the patient means in their own language. Avoid quick reassurance, slogans, or assumptions about religion. " +
      "Explore meaning by asking what has mattered, what still feels connected, what feels unfinished, and who the patient wants involved. Offer chaplaincy, counseling, or community support as options, not as a way to exit the conversation.",
  },
  {
    id: "palliative-caregiver-burnout-home",
    specialty: "palliative",
    category: "caregiver",
    tags: ["communication", "caregiver-burnout", "home-hospice", "respite", "boundaries"],
    technique: "Caregiver Validation",
    title: "Home Hospice Caregiver Burnout: Make Help Legitimate",
    content:
      "Family caregivers may believe exhaustion, resentment, or anger means they are failing the patient. Start by naming that caregiving is real work and that needing help does not mean loving less. " +
      "Validation should be followed by specifics. Ask about the hardest hour of the day, sleep, toileting or transfers, medication anxiety, family conflict, finances, and who else can safely help. " +
      "Boundary setting can be framed as sustaining care. A useful plan identifies one immediate relief step, one backup contact, and one conversation the caregiver should not have to manage alone.",
  },
  {
    id: "palliative-pediatric-goals",
    specialty: "palliative",
    category: "peds_pall",
    tags: ["communication", "pediatric-palliative", "parents", "child-voice", "hope"],
    technique: "Child Voice Inclusion",
    title: "Pediatric Palliative Goals: Align Parents and Include the Child",
    content:
      "Parents who disagree about treatment usually share a goal of loving and protecting the child. Begin by naming that shared commitment before exploring different views of hope and harm. " +
      "Child voice inclusion means asking what the child understands, what they are asking, and what decisions should remain with adults. Do not make the child responsible for choosing life-prolonging treatment versus comfort. " +
      "Hope with honesty can hold more than one hope at once: hope for more time, less suffering, meaningful experiences, and the best possible day tomorrow. Family meetings should end with what will be said to the child and by whom.",
  },
  {
    id: "palliative-artificial-nutrition-values",
    specialty: "palliative",
    category: "family_mtg",
    tags: ["communication", "artificial-nutrition", "feeding", "advanced-illness", "values"],
    technique: "Substitute Judgment",
    title: "Artificial Nutrition: Connect Decisions to the Patient's Values",
    content:
      "Feeding decisions can symbolize love, duty, culture, and fear of abandonment. If the clinician begins with procedure risks alone, families may feel accused of neglect or pressured to prove love. " +
      "Substitute judgment asks what the patient would say if they could understand the current condition and speak for themselves. Explore what eating meant to the patient, what burdens they feared, and what kind of care they trusted family to choose. " +
      "Recommendation framing should make clear that comfort-focused care includes careful mouth care, presence, and attention to distress. Summarize the values heard before recommending a path.",
  },
  {
    id: "critical-icu-family-meeting",
    specialty: "critical",
    category: "family_mtg",
    tags: ["communication", "icu", "prognosis", "uncertainty", "family-meeting"],
    technique: "Best-Case/Worst-Case",
    title: "ICU Prognosis: Best-case, Worst-case, Most Likely",
    content:
      "ICU families often ask for certainty when the team can only offer trajectories. A structured meeting helps make uncertainty usable: start with what the family understands, give a concise medical update, then describe best-case, worst-case, and most likely scenarios. " +
      "Avoid hiding behind percentages alone. Translate uncertainty into what the team is watching, what changes would be encouraging or concerning, and when the next update will occur. " +
      "NURSE statements help families tolerate uncertainty: 'I can see not knowing is excruciating.' Recommendations should connect to the patient's values when those values are known.",
  },
  {
    id: "critical-comfort-transition",
    specialty: "critical",
    category: "bad_news",
    tags: ["communication", "icu", "anoxic-brain-injury", "comfort-care", "withdrawal"],
    technique: "Warning Shot",
    title: "Transitioning from Life Support to Comfort-focused Care",
    content:
      "Before devastating ICU news, use a warning shot: 'I am afraid we have very difficult news.' Then state the prognosis plainly and pause. Euphemisms such as 'he may not be himself' can create false hope when recovery of meaningful consciousness is not expected. " +
      "Silence is a clinical skill. Families need time before logistics. Respond to emotion before explaining ventilator withdrawal or medications. " +
      "When recommending comfort-focused care, connect the recommendation to the patient's values and the medical reality: 'Because he will not wake up in a way he would recognize as living, we recommend focusing on keeping him comfortable and allowing a natural death.'",
  },
  {
    id: "critical-sepsis-uncertainty-update",
    specialty: "critical",
    category: "sepsis",
    tags: ["communication", "septic-shock", "uncertainty", "family-update", "trajectory"],
    technique: "Situation Summary",
    title: "Septic Shock Updates: Make Uncertainty Usable",
    content:
      "Families at an ICU bedside see machines, alarms, tubes, and fluctuating numbers before they understand the story. Start with a one-minute situation summary: what brought the patient to the ICU, what supports are being used, and what the team is watching now. " +
      "Uncertainty framing should avoid both false reassurance and vague pessimism. Explain the trajectory in observable terms: what would count as improvement, what would be concerning, and when the next meaningful reassessment will occur. " +
      "A family check-in asks what they heard, what feels most frightening, and whether there are language, access, or cultural needs that could make updates easier to understand.",
  },
  {
    id: "critical-vent-trach-decision",
    specialty: "critical",
    category: "ventilator",
    tags: ["communication", "mechanical-ventilation", "tracheostomy", "surrogate", "values"],
    technique: "Best-Case/Worst-Case",
    title: "Tracheostomy Decisions: Explain the Life Path, Not Only the Procedure",
    content:
      "A tracheostomy conversation can sound procedural when the surrogate is really asking what kind of life may follow prolonged ventilation. Begin by asking what the family understands about why liberation from the ventilator has been difficult. " +
      "Best-case, worst-case, and most-likely framing helps compare tracheostomy as a bridge, a prolonged dependence pathway, or a step that may not meet the patient's goals. Use functional language instead of only technical anatomy. " +
      "Values elicitation should ask what the patient would consider an acceptable recovery, what burdens they feared, and what milestones would show the bridge is working.",
  },
  {
    id: "critical-delirium-family-engagement",
    specialty: "critical",
    category: "icu_delirium",
    tags: ["communication", "icu-delirium", "family-engagement", "reorientation", "abcdef"],
    technique: "Family Engagement",
    title: "ICU Delirium: Explain Confusion and Invite Family Help",
    content:
      "ICU delirium can look like the patient is losing their identity. Families may feel unprepared, frightened, or blamed. Start by naming that the confusion is real, common in critical illness, and not a moral failure by the patient or family. " +
      "Plain language helps: the brain is under stress from illness, sleep disruption, medications, pain, and the ICU environment. Avoid promising that it will resolve immediately. " +
      "Family engagement can include familiar voice, glasses or hearing aids, calm reorientation, sleep cues, photos, and telling staff what comforts or agitates the patient. The family should feel useful, not responsible for fixing delirium.",
  },
  {
    id: "critical-brain-death-beating-heart",
    specialty: "critical",
    category: "neurocritical",
    tags: ["communication", "brain-death", "death-by-neurologic-criteria", "beating-heart", "family"],
    technique: "Plain Language",
    title: "Brain Death: Address the Beating Heart Directly",
    content:
      "Brain death conversations are uniquely confusing because the ventilator can make the chest rise and the monitor may show a heartbeat. Give a warning shot before the conclusion, then state plainly that brain death means the person has died. " +
      "Address the visible contradiction directly: machines can move air and medicines can support circulation for a time, but they cannot restore brain function once death by neurologic criteria has been determined. Avoid euphemisms such as 'almost gone.' " +
      "Silence and repetition are expected. Families may ask the same question several times; answer consistently, compassionately, and without implying that confusion is unreasonable.",
  },
  {
    id: "critical-ecmo-boundary-setting",
    specialty: "critical",
    category: "organ_support",
    tags: ["communication", "ecmo", "requested-treatment", "boundaries", "shared-decision-making"],
    technique: "Empathic Boundary Setting",
    title: "ECMO Requests: Empathy Before a Clear Boundary",
    content:
      "When families ask for ECMO after internet searches or outside advice, the request often reflects love and terror rather than misunderstanding alone. Start by acknowledging why they are reaching for every possible option. " +
      "Boundary setting should be clear and explanatory: what ECMO is designed to do, what physiologic conditions it cannot overcome, and why the team believes it would not help this patient. Avoid hiding behind 'not a candidate' as the whole explanation. " +
      "Shared decision-making still applies to goals and next steps even when a requested treatment is not offered. Make a recommendation, invite questions, and name what the team will continue to do.",
  },
  {
    id: "critical-crrt-multiorgan-goals",
    specialty: "critical",
    category: "organ_support",
    tags: ["communication", "crrt", "multi-organ-failure", "renal-support", "goals"],
    technique: "Prognosis as Trajectory",
    title: "CRRT in Multi-organ Failure: Tie Organ Support to the Whole Trajectory",
    content:
      "Continuous dialysis can sound like one more fixable organ problem, while the ICU team may be worried about a whole-body trajectory. Begin by separating kidney support from overall recovery. " +
      "Prognosis as trajectory describes where the patient has been, what has changed despite support, and what signs would suggest movement toward or away from a recoverable path. " +
      "Recommendation framing should connect the option to the patient's values: whether CRRT is a bridge to a goal the patient would value, a time-limited trial with milestones, or a treatment likely to prolong dying.",
  },
  {
    id: "critical-time-limited-trial",
    specialty: "critical",
    category: "advance_care",
    tags: ["communication", "time-limited-trial", "life-support", "ards", "milestones"],
    technique: "Time-Limited Trial Framing",
    title: "Time-limited Trials: Define Time, Milestones, and Reassessment",
    content:
      "A time-limited trial can help families who are not ready to limit treatment and clinicians who worry that burdens are growing. It should not be a vague promise to 'see how things go.' " +
      "Name the treatment being continued, the time frame, the clinical milestones that would indicate progress, and the changes that would mean the trial is not achieving the patient's goals. " +
      "Hope with honesty acknowledges the family's hope for recovery while preparing them for a scheduled conversation if the patient is not improving. Document who will be present and what decision will be revisited.",
  },
  {
    id: "critical-post-icu-recovery",
    specialty: "critical",
    category: "icu_recovery",
    tags: ["communication", "post-icu-syndrome", "recovery", "caregiver-coaching", "expectations"],
    technique: "Expectation Setting",
    title: "Post-ICU Recovery: Normalize the Long Road Without Minimizing It",
    content:
      "Survivors may leave the ICU with weakness, memory gaps, sleep disruption, mood changes, and fear, while families expect gratitude or rapid normalcy. Start by validating survival and struggle at the same time. " +
      "Expectation setting should describe recovery as uneven and functional: walking farther, sleeping better, thinking more clearly, or tolerating daily tasks. Avoid making the patient feel ungrateful for being distressed. " +
      "Caregiver coaching helps family members support recovery without pushing too hard. Ask what the patient remembers, what scares them, and what one small goal would feel meaningful this week.",
  },
  {
    id: "critical-family-update-plan",
    specialty: "critical",
    category: "family_mtg",
    tags: ["communication", "family-updates", "surrogate", "equity", "meeting-structure"],
    technique: "Meeting Structure",
    title: "ICU Family Updates: Build a Reliable Communication Plan",
    content:
      "Repeated calls and fragmented updates usually signal fear and unreliable communication, not a difficult family. Begin by acknowledging that the ICU is confusing and that the team wants one accurate, reliable channel. " +
      "A structured update plan identifies the legal or practical surrogate, a single point of contact when possible, expected update times, urgent exception rules, and how information will be shared with the larger family. " +
      "Equity checks matter: ask about language needs, hearing or literacy barriers, technology access, cultural expectations, and who may be excluded if the plan relies only on one channel.",
  },
  {
    id: "critical-urgent-consent",
    specialty: "critical",
    category: "consent",
    tags: ["communication", "urgent-consent", "central-line", "shock", "teach-back"],
    technique: "Consent Under Pressure",
    title: "Urgent ICU Consent: Concise, Respectful, and Checked",
    content:
      "Urgent consent in the ICU must be brief without becoming coercive. Start with why the procedure is needed now and what problem it is meant to address. " +
      "Use plain language for the major risks, expected benefit, and practical alternatives, scaled to the urgency. Avoid exhaustive technical detail that overwhelms a frightened patient who still needs enough information to choose. " +
      "Teach-back can be one short question: 'Can you tell me what you understand we are recommending and why?' Include a partner or surrogate when feasible, but keep the awake patient centered.",
  },
];

// ---------------------------------------------------------------------------
// Combined Knowledge Base
// ---------------------------------------------------------------------------

// Tag existing psychiatric chunks by default (any chunk without an explicit
// specialty is treated as psychiatry, preserving backward compatibility).
const withDefaultSpecialty = (chunks: KnowledgeChunk[], defaultSpecialty: string): KnowledgeChunk[] =>
  chunks.map((c) => ({ ...c, specialty: c.specialty ?? defaultSpecialty }));

export const KNOWLEDGE_BASE: KnowledgeChunk[] = [
  ...withDefaultSpecialty(diagnosticChunks,  "psychiatry"),
  ...withDefaultSpecialty(techniqueChunks,   "psychiatry"),
  ...withDefaultSpecialty(interactionChunks, "psychiatry"),
  ...emergencyChunks,
  ...specialtyCommunicationChunks,
];

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

export function getChunksByCategory(category: string): KnowledgeChunk[] {
  return KNOWLEDGE_BASE.filter(
    (chunk) =>
      chunk.category === category ||
      chunk.tags.includes(category) ||
      chunk.tags.includes("all-categories")
  );
}

// Filter the knowledge base to a single specialty — lets the retriever
// pull only the appropriate corpus when a scenario runs. Falls back to the
// full base if no specialty is specified (preserves existing behaviour).
export function getChunksBySpecialty(specialty?: string): KnowledgeChunk[] {
  if (!specialty) return KNOWLEDGE_BASE;
  return KNOWLEDGE_BASE.filter((chunk) => chunk.specialty === specialty);
}
