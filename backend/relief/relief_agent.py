# relief_agent.py

import os
import json
import re
from dotenv import load_dotenv
from groq import Groq

# Load environment variables from .env
load_dotenv()

class ReliefAgent:
    def __init__(self):
        self.schemes = []
        self.load_schemes()

    def load_schemes(self):
        try:
            # Locate schemes.json relative to this file
            current_dir = os.path.dirname(os.path.abspath(__file__))
            json_path = os.path.join(current_dir, "schemes.json")
            with open(json_path, "r", encoding="utf-8") as f:
                self.schemes = json.load(f)
        except Exception as e:
            print(f"Error loading schemes.json: {e}")
            self.schemes = []

    def match_schemes(self, message: str):
        if not message:
            return []

        msg_lower = message.lower()

        # 1. Keywords definitions
        states = ["tamil nadu", "tamilnadu", "tn"]
        districts = ["vellore", "chennai", "kanchipuram", "thanjavur", "madurai", "cuddalore", "salem", "tiruvannamalai"]
        crops = ["rice", "tomato", "cotton", "sugarcane", "maize", "coconut", "groundnut", "banana", "oil palm", "mango"]
        
        # Mapping variations of crops
        crop_synonyms = {
            "paddy": "rice",
            "cane": "sugarcane",
            "tomatoes": "tomato"
        }
        for syn, target in crop_synonyms.items():
            if syn in msg_lower:
                msg_lower += f" {target}"

        conditions_map = {
            "flood": ["flood", "flooding", "waterlogged", "submerged", "inundated"],
            "heavy rain": ["heavy rain", "rain", "rainfall", "downpour", "storm", "cyclone", "excess rainfall"],
            "drought": ["drought", "dry", "water shortage", "no rain", "scarcity", "arid"],
            "crop loss": ["loss", "damage", "ruined", "destroyed", "fail", "failure"],
            "pest": ["pest", "disease", "insect", "worm", "fungus", "blight", "bugs", "infestation"]
        }

        # 2. Extract found attributes in user query
        found_states = [s for s in states if s in msg_lower]
        found_districts = [d for d in districts if d in msg_lower]
        found_crops = [c for c in crops if c in msg_lower]
        
        found_conditions = []
        for cond, keywords in conditions_map.items():
            if any(k in msg_lower for k in keywords):
                found_conditions.append(cond)

        # 3. Score each scheme
        scored_schemes = []
        for s in self.schemes:
            score = 0
            
            # State Score
            if found_states:
                # Check if state is in scheme list (or "All")
                if any(any(st in sc_st.lower() for st in found_states) for sc_st in s.get("states", [])) or "all" in [sc_st.lower() for sc_st in s.get("states", [])]:
                    score += 3
            
            # Crop Score
            if found_crops:
                if any(c in [sc_c.lower() for sc_c in s.get("crop_types", [])] for c in found_crops) or "all" in [sc_c.lower() for sc_c in s.get("crop_types", [])]:
                    score += 3
            
            # Condition Score
            if found_conditions:
                if any(c in [sc_cond.lower() for sc_cond in s.get("conditions", [])] for c in found_conditions) or "all" in [sc_cond.lower() for sc_cond in s.get("conditions", [])]:
                    score += 3
            
            # District Score
            if found_districts:
                if any(d in [sc_d.lower() for sc_d in s.get("districts", [])] for d in found_districts) or "all" in [sc_d.lower() for sc_d in s.get("districts", [])]:
                    score += 2
                    
            # Category Score (Bonus if query mentions category text)
            category_lower = s.get("category", "").lower()
            if any(term in category_lower for term in ["insurance", "relief", "support", "mechanization", "welfare", "marketing", "irrigation", "soil", "seed"]):
                # check if category term is in query
                for term in ["insurance", "relief", "support", "mechanization", "welfare", "marketing", "irrigation", "soil", "seed"]:
                    if term in msg_lower and term in category_lower:
                        score += 1
                        break

            if score > 0:
                # Create a copy with the score added
                scheme_copy = s.copy()
                scheme_copy["relevance_score"] = score
                scored_schemes.append(scheme_copy)

        # Sort by relevance score descending
        scored_schemes.sort(key=lambda x: x["relevance_score"], reverse=True)
        
        # Return top 4 matched schemes
        return scored_schemes[:4]

    def chat(self, message: str, language: str = "English"):
        # Match schemes locally
        matched = self.match_schemes(message)

        # Retrieve settings
        api_key = os.getenv("GROQ_API_KEY")
        model = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

        if not api_key or api_key == "YOUR_KEY_HERE":
            print("Groq API key missing or default placeholder found. Using fallback response.")
            return self.get_fallback_response(matched, language)

        # Set up system instructions
        system_prompt = (
            "You are GreenNova Government Relief Assistant, a supportive agricultural conversational bot.\n"
            "You help farmers understand potentially relevant government agriculture and disaster-relief schemes.\n\n"
            "CRITICAL RULES:\n"
            "1. Use ONLY the schemes provided in the context below.\n"
            "2. Do not invent scheme names, eligibility requirements, or application procedures.\n"
            "3. Do not invent or assume exact compensation amounts. If not specified in the scheme, state that it is subject to official assessment.\n"
            "4. NEVER claim that a farmer is definitely eligible. Use cautious phrases like 'You may be eligible based on the details provided' or 'This scheme may be relevant'.\n"
            "5. Always include a reminder that final eligibility is subject to verification by the official government department.\n"
            "6. Keep explanations simple, farmer-friendly, and concise.\n\n"
            f"LANGUAGE RULE:\n"
            f"The user selected the language: {language}.\n"
            "If the language is 'Tamil', respond in clear, polite Tamil.\n"
            "If the language is 'Tanglish', respond in simple Tamil written in the English alphabet (e.g. 'Enna tomato crop damage aayiduchu...').\n"
            "Otherwise, respond in clear English.\n\n"
            "CONTEXT SCHEMES:\n"
        )

        if matched:
            for s in matched:
                system_prompt += (
                    f"- ID: {s['scheme_id']}\n"
                    f"  Name: {s['scheme_name']}\n"
                    f"  Category: {s['category']}\n"
                    f"  Level: {s['level']}\n"
                    f"  Assistance: {s['assistance']}\n"
                    f"  Documents: {', '.join(s['documents'])}\n"
                    f"  Application Method: {s['application_method']}\n"
                    f"  Description: {s['description']}\n\n"
                )
        else:
            system_prompt += "No schemes matched the user's specific keywords. Mention that they can provide details like their crop, district, and damage type to search again.\n"

        try:
            client = Groq(api_key=api_key)
            completion = client.chat.completions.create(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": message}
                ],
                model=model,
                temperature=0.2,
                max_tokens=1024
            )
            bot_message = completion.choices[0].message.content
            return {
                "message": bot_message,
                "language": language,
                "matched_schemes": matched,
                "fallback": False
            }
        except Exception as e:
            print(f"Groq API call error: {e}. Falling back.")
            return self.get_fallback_response(matched, language)

    def get_fallback_response(self, matched, language: str):
        # Default static templates based on language
        if language == "Tamil":
            msg = (
                "வழங்கப்பட்ட தகவலின் அடிப்படையில், இந்த திட்டங்கள் உங்களுக்குப் பொருந்தக்கூடும். "
                "தற்போதைய தகுதி மற்றும் விண்ணப்பத் தேவைகளை அதிகாரப்பூர்வ அரசாங்கத் துறை மூலம் சரிபார்க்கவும்."
            )
        elif language == "Tanglish":
            msg = (
                "Neenga kudutha information padi, indha schemes ungaluku relevant-a irukalam. "
                "Dhayavu seidhu actual eligibility matrum apply panra steps-a official government office la verify pannikonga."
            )
        else:
            msg = (
                "Based on the information provided, these schemes may be relevant. "
                "Please verify current eligibility and application requirements through the official government department."
            )

        return {
            "message": msg,
            "language": language,
            "matched_schemes": matched,
            "fallback": True
        }
