import os
import brevo_python
from brevo_python.rest import ApiException
from django.conf import settings

def send_loot_email(user_email, player_name, item_name, rarity, template_id):
    if not settings.BREVO_API_KEY or not user_email:
        return False
    configuration = brevo_python.Configuration()
    configuration.api_key['api-key'] = settings.BREVO_API_KEY
    api_instance = brevo_python.TransactionalEmailsApi(brevo_python.ApiClient(configuration))
    send_smtp_email = brevo_python.SendSmtpEmail(
        to=[{"email": user_email, "name": player_name}],
        template_id=template_id,
        params={
            "player_name": player_name,
            "item_name": item_name,
            "rarity": rarity
        }
    )
    try:
        api_instance.send_transac_email(send_smtp_email)
        print(f"Loot mail sent to {player_name}!")
        return True
    except ApiException as e:
        print(f"Exception when calling Brevo API: {e}")
        return False

def send_mission_email(user_email, player_name, enemy_name, tier, target_steps, reward_exp, hp_penalty, world_region):
    """Send morning enemy encounter alert via Brevo (uses template ID if configured, else inline HTML)."""
    if not settings.BREVO_API_KEY or not user_email:
        return False
    configuration = brevo_python.Configuration()
    configuration.api_key['api-key'] = settings.BREVO_API_KEY
    api_instance = brevo_python.TransactionalEmailsApi(brevo_python.ApiClient(configuration))
    template_id_raw = os.getenv("BREVO_MISSION_TEMPLATE_ID", "").strip()
    if template_id_raw.isdigit():
        send_smtp_email = brevo_python.SendSmtpEmail(
            to=[{"email": user_email, "name": player_name}],
            template_id=int(template_id_raw),
            params={
                "player_name": player_name,
                "enemy_name": enemy_name,
                "tier": tier,
                "target_steps": target_steps,
                "reward_exp": reward_exp,
                "hp_penalty": hp_penalty,
                "world_region": world_region,
            },
        )
    else:
        sender_email = os.getenv("BREVO_SENDER_EMAIL", "barnwalkaushik@gmail.com").strip()
        html_body = f"""
        <div style="font-family: Georgia, serif; background:#0a0a0f; color:#f0e8d8; padding:24px; border:2px solid #d4a017; max-width:560px; margin:auto;">
          <h2 style="color:#d4a017; margin-top:0;">⚔️ Guild Encounter Alert: {enemy_name}</h2>
          <p>Hail, <strong>{player_name}</strong>!</p>
          <p>Scouts in <strong>{world_region}</strong> spotted a <strong>{tier}</strong> threat blocking your path today: <strong>{enemy_name}</strong>.</p>
          <ul style="line-height:1.8;">
            <li><strong>Step Goal to Defeat:</strong> {target_steps:,} steps</li>
            <li><strong>Victory Reward:</strong> +{reward_exp} Bonus EXP</li>
            <li><strong>Defeat Risk:</strong> -{hp_penalty} HP at midnight</li>
          </ul>
          <p><a href="https://isekai-tracker.up.railway.app/dashboard" style="display:inline-block; background:#4338ca; color:#ffffff; padding:10px 18px; text-decoration:none; font-weight:bold;">Open Stronghold</a></p>
        </div>
        """
        send_smtp_email = brevo_python.SendSmtpEmail(
            to=[{"email": user_email, "name": player_name}],
            sender={"email": sender_email, "name": "Isekai Tracker Guild"},
            subject=f"⚔️ {tier} Encounter: {enemy_name} awaits in {world_region}!",
            html_content=html_body,
        )
    try:
        api_instance.send_transac_email(send_smtp_email)
        return True
    except ApiException as e:
        print(f"Exception when calling Brevo Mission API: {e}")
        return False