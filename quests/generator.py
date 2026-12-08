from datetime import date
import random
import re
import time
import urllib.parse
import cloudinary.uploader
import requests
from django.conf import settings
from groq import Groq

from players.models import InventoryItem, PlayerProfile
from tracker.constants import REGION_ENEMIES, WORLD_REGIONS
from tracker.models import DailyMission
from .models import DailyStory

GROQ_CLIENT = Groq(api_key=settings.GROQ_API_KEY)

CAMERA_ANGLES = [
    "wide panoramic shot",
    "cinematic low-angle shot",
    "over-the-shoulder travel shot",
    "atmospheric environmental vista",
    "warm medium shot",
    "dynamic three-quarter action shot",
]

LIGHTING_MOODS = [
    "golden hour sunlight",
    "crisp misty dawn light",
    "bright midday sun with crisp shadows",
    "amber twilight dusk",
    "moonlit starry night glow",
    "warm lantern and campfire glow",
]

def _get_region_env_desc(world_region: str, current_location: str) -> str:
    """Resolve rich visual environment description from WORLD_REGIONS."""
    for zone in WORLD_REGIONS.values():
        if zone["region"] == world_region or zone["location"] == current_location:
            return zone["env_desc"]
    return "vast fantasy wilderness, winding trails, and distant mountain peaks"

def _pick_step_tier_event(steps: int, world_region: str, leveled_up: bool, found_item) -> tuple[str, bool]:
    """Choose a varied narrative event scaled to the player's actual daily step count."""
    if steps < 3000 and not leveled_up and not found_item:
        rest_events = [
            "Tavern & Rest: The hero rests at a local inn or roadside camp, repairs gear, and shares tales with travelers. NO COMBAT.",
            "Merchant & Lore: The hero visits a quiet roadside stall, studies an old map, and prepares supplies for tomorrow. NO COMBAT.",
            "Quiet Training: The hero practices stances, tunes their focus, and takes in the calm scenery around camp. NO COMBAT.",
        ]
        return random.choice(rest_events), False
    if steps < 8000 and not leveled_up:
        if random.random() < 0.25:
            enemy_list = REGION_ENEMIES.get(world_region, ["Wandering Beasts"])
            chosen_enemy = random.choice(enemy_list)
            return f"Brief Skirmish: While scouting the trail, the hero fends off a wandering {chosen_enemy}.", True
        explore_events = [
            "Trail Exploration: The hero discovers weathered ruins, deciphers an inscription, or follows a scenic ridge. NO COMBAT.",
            "Wayfarer Encounter: The hero helps a stranded caravan or exchanges rumors with a traveling scholar. NO COMBAT.",
            "Hidden Vista: The hero finds a quiet shrine, natural spring, or overlook revealing the road ahead. NO COMBAT.",
        ]
        return random.choice(explore_events), False
    # High-step day (8,000+ steps) or milestone level-up / loot day
    if random.random() < 0.55:
        enemy_list = REGION_ENEMIES.get(world_region, ["Wandering Beasts"])
        chosen_enemy = random.choice(enemy_list)
        return f"High-Stakes Combat: After a long march, the hero clashes decisively with a fierce {chosen_enemy}.", True
    epic_events = [
        "Grand Discovery: After a tireless trek, the hero uncovers an ancient monument or hidden passage in the realm. NO COMBAT.",
        "Endurance March: Pushing past exhaustion through shifting weather, the hero reaches a breathtaking landmark at dusk. NO COMBAT.",
    ]
    return random.choice(epic_events), False

def _clean_visual_dna(visual_description: str, is_combat: bool) -> str:
    """Keep character DNA concise and strip dark storm/void buzzwords on non-combat shots."""
    text = (visual_description or "fantasy traveler").strip()
    if not is_combat:
        text = re.sub(r"\b(void|storm|abyss|lightning|darkness)\b", "traveler", text, flags=re.IGNORECASE)
    return text[:180]

def _upload_image_bytes(image_bytes: bytes) -> str:
    """Upload generated image bytes to Cloudinary and return secure_url."""
    upload_result = cloudinary.uploader.upload(
        image_bytes,
        folder="isekai_tracker/stories",
        resource_type="image",
    )
    return upload_result.get("secure_url", "")

def generate_scene_image(prompt_text: str, seed: int, max_attempts: int = 2) -> str:
    """Generate scene image via HuggingFace Inference API (if configured) or Pollinations, then upload to Cloudinary."""
    hf_key = getattr(settings, "HUGGINGFACE_API_KEY", "")
    if hf_key:
        try:
            hf_url = "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell"
            hf_res = requests.post(
                hf_url,
                headers={"Authorization": f"Bearer {hf_key}"},
                json={"inputs": prompt_text},
                timeout=25,
            )
            if hf_res.status_code == 200 and len(hf_res.content) > 1000:
                secure_url = _upload_image_bytes(hf_res.content)
                if secure_url:
                    return secure_url
            print(f"--- WARNING: HuggingFace image returned status {hf_res.status_code} ---")
        except Exception as e:
            print(f"--- WARNING: HuggingFace image failed: {e} ---")
    encoded_prompt = urllib.parse.quote(prompt_text)
    img_url = (
        f"https://image.pollinations.ai/prompt/{encoded_prompt}"
        f"?width=768&height=512&seed={seed}&nologo=true"
    )
    headers = {"User-Agent": "Mozilla/5.0"}
    for attempt in range(1, max_attempts + 1):
        try:
            response = requests.get(img_url, headers=headers, timeout=18)
            if response.status_code == 200 and len(response.content) > 1000:
                secure_url = _upload_image_bytes(response.content)
                if secure_url:
                    return secure_url
            print(f"--- WARNING: Pollinations attempt {attempt} returned status {response.status_code} ---")
        except Exception as e:
            print(f"--- WARNING: Image attempt {attempt} failed: {e} ---")
        if attempt < max_attempts:
            time.sleep(2)
    return ""

def _build_fallback_scene_prompt(
    player: PlayerProfile,
    action: str,
    is_combat: bool,
    camera: str,
    lighting: str,
) -> str:
    """Construct a scene-first anime prompt putting composition, environment, and lighting before DNA."""
    env_desc = _get_region_env_desc(player.world_region, player.current_location)
    clean_dna = _clean_visual_dna(player.visual_description, is_combat=is_combat)
    return (
        f"{camera} of {env_desc}, {lighting}, "
        f"featuring {clean_dna} {action}, "
        f"vibrant anime light novel illustration, detailed scenery, no text"
    )

def regenerate_story_image(story: DailyStory) -> str:
    """Regenerate and persist an illustration for an existing DailyStory."""
    player = story.player
    region = story.world_region or player.world_region
    location = story.location_name or player.current_location
    env_desc = _get_region_env_desc(region, location)
    is_combat = any(
        word in (story.memory_summary + " " + story.content).lower()
        for word in ("ambush", "battle", "clash", "fought", "skirmish", "combat", "slay")
    )
    camera = random.choice(CAMERA_ANGLES)
    lighting = random.choice(LIGHTING_MOODS)
    clean_dna = _clean_visual_dna(player.visual_description, is_combat=is_combat)
    summary_clause = (story.memory_summary or "journeying across the realm").rstrip(".")[:120]
    prompt_text = (
        f"{camera} of {env_desc}, {lighting}, "
        f"depicting {clean_dna}, scene: {summary_clause}, "
        f"vibrant anime light novel illustration, expressive scenery, no text"
    )
    unique_seed = (player.ai_seed or 42) + story.id + random.randint(1, 9999)
    new_url = generate_scene_image(prompt_text, seed=unique_seed, max_attempts=3)
    if new_url:
        story.image_url = new_url
        story.save(update_fields=["image_url"])
    return new_url

# Added target_level to ensure delayed tasks write for the correct milestone
def generate_isekai_chapter(player_id, steps, exp_gained, leveled_up, target_level=None, found_item=None, story_date=None):
    print(f"--- DEBUG: Starting Story Gen for Player {player_id} ---")
    player = PlayerProfile.objects.get(id=player_id)
    equipped_items = InventoryItem.objects.filter(player=player, is_equipped=True).select_related("item")
    gear_names = [inv.item.name for inv in equipped_items]
    gear_context = ", ".join(gear_names) if gear_names else "simple traveler attire"
    current_story_level = target_level if target_level is not None else player.level
    recent_stories = list(DailyStory.objects.filter(player=player).order_by("-date", "-id")[:2])
    previous_memory = (
        " | ".join(s.memory_summary for s in reversed(recent_stories))
        if recent_stories
        else "The hero awakens in a new world with no memory."
    )
    env_desc = _get_region_env_desc(player.world_region, player.current_location)
    mission = (
        DailyMission.objects.filter(player=player, date=story_date).first()
        if story_date
        else None
    )
    if mission and mission.status == "VICTORY":
        day_vibe = (
            f"Mission Victory: After marching {steps} steps, the hero defeated the "
            f"{mission.tier.lower()} threat {mission.enemy_name} in a decisive battle!"
        )
        is_combat = True
    elif mission and mission.status == "DEFEATED":
        day_vibe = (
            f"Narrow Escape: Ambushed by {mission.enemy_name}, the hero fell short of the "
            f"{mission.target_steps:,}-step mark and retreated after taking {mission.hp_penalty} HP damage."
        )
        is_combat = True
    else:
        day_vibe, is_combat = _pick_step_tier_event(steps, player.world_region, leveled_up, found_item)
    camera = random.choice(CAMERA_ANGLES)
    lighting = random.choice(LIGHTING_MOODS)
    item_context = f"During the journey, the hero discovered a {found_item.name}!" if found_item else ""
    story_length = "6-sentence epic chapter" if (current_story_level % 10 == 0) else "3-sentence immersive narrative chapter"

    # 1: Text & Dedicated Scene Prompt Generation (Groq)
    narrative_prompt = f"""
    {item_context}
    System: You are an Isekai Light Novel narrator.
    Character DNA: {player.visual_description}
    Available Gear (mention at most ONE piece naturally, do not list all): {gear_context}
    World State: {player.current_location} ({player.world_region}) — Visual setting: {env_desc}.
    Today's Event: {day_vibe}
    Recent Memory (do NOT repeat yesterday's wording or opening): {previous_memory}
    Today's Data: {player.user.username} walked {steps} steps and gained {exp_gained} EXP.
    Level Progress: Now Level {current_story_level}. Leveled Up: {leveled_up}.

    Task:
    1. STORY: Write a {story_length} focusing on Today's Event with fresh prose. Mention at most ONE equipped item only if it fits naturally.
    2. SUMMARY: A concise 1-sentence plot summary for tomorrow's memory.
    3. ACTION: A short 3-5 word phrase describing ONLY the primary physical action (e.g., 'crossing sunlit dunes', 'studying an ancient map', 'parrying a stone golem').
    4. SCENE: A pure visual illustration prompt starting with "{camera} of {env_desc}, {lighting}", showing the character's action and environment in vibrant anime light novel art style. Do NOT include stat numbers, XP, or "storm/void" dark lightning unless the scene is actually combat.
    IMPORTANT: Provide the response in this EXACT format:
    STORY: [The story content]
    SUMMARY: [The summary content]
    ACTION: [The action phrase]
    SCENE: [The visual scene prompt]
    """

    print("--- DEBUG: Calling Groq API ---")
    try:
        chat_completion = GROQ_CLIENT.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": "You are a creative writer and art director for an Isekai adventure game.",
                },
                {
                    "role": "user",
                    "content": narrative_prompt,
                },
            ],
            model="qwen/qwen3.8-27b",
            temperature=0.85,
        )
        raw_text = chat_completion.choices[0].message.content or ""
    except Exception as e:
        print(f"--- ERROR: Groq API Call failed: {e} ---")
        raw_text = ""
    story_content = f"The hero {player.user.username} pressed onward through {player.current_location}."
    summary_content = f"{player.user.username} explored {player.current_location}."
    current_action = "walking along the trail"
    llm_scene_prompt = ""
    if raw_text:
        story_match = re.search(r"STORY:(.*?)SUMMARY:", raw_text, re.DOTALL | re.IGNORECASE)
        summary_match = re.search(r"SUMMARY:(.*?)ACTION:", raw_text, re.DOTALL | re.IGNORECASE)
        action_match = re.search(r"ACTION:(.*?)(?:SCENE:|$)", raw_text, re.DOTALL | re.IGNORECASE)
        scene_match = re.search(r"SCENE:(.*)", raw_text, re.DOTALL | re.IGNORECASE)
        if story_match:
            story_content = story_match.group(1).replace("#", "").replace("*", "").strip()
        elif len(raw_text) > 50:
            story_content = raw_text[:500].strip()
        if summary_match:
            summary_content = summary_match.group(1).replace("#", "").replace("*", "").strip()
        if action_match:
            current_action = action_match.group(1).replace("#", "").replace("*", "").strip()
        if scene_match:
            llm_scene_prompt = scene_match.group(1).replace("#", "").replace("*", "").strip()

    # 2: Image Generation (Scene-first prompt + unique seed + retry/backoff -> Cloudinary)
    if llm_scene_prompt and len(llm_scene_prompt) > 25:
        prompt_text = f"{llm_scene_prompt}, anime light novel illustration, no text"
    else:
        prompt_text = _build_fallback_scene_prompt(
            player=player,
            action=current_action,
            is_combat=is_combat,
            camera=camera,
            lighting=lighting,
        )

    day_ordinal = story_date.toordinal() if isinstance(story_date, date) else date.today().toordinal()
    story_count = DailyStory.objects.filter(player=player).count()
    unique_seed = (player.ai_seed or 42) + (day_ordinal % 10000) + story_count

    print("--- DEBUG: Generating Scene Image ---")
    generated_image_url = generate_scene_image(prompt_text, seed=unique_seed, max_attempts=3)

    # 3: Saving to Database
    create_kwargs = dict(
        player=player,
        content=story_content,
        memory_summary=summary_content,
        image_url=generated_image_url,
        level_at_time=current_story_level,
        world_region=player.world_region,
        location_name=player.current_location,
        steps_taken=steps,
        exp_gained=exp_gained,
        found_item_name=found_item.name if found_item else None,
    )
    if story_date:
        create_kwargs["date"] = story_date
    new_entry = DailyStory.objects.create(**create_kwargs)
    return new_entry
