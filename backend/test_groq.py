import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

print("================================")
print("GROQ TEST")
print("================================")

if not api_key:
    print("❌ API KEY NOT FOUND")
    exit()

print("✅ API KEY FOUND")

client = Groq(api_key=api_key)

try:

    response = client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[
            {
                "role": "system",
                "content": "You are a helpful agricultural government relief assistant."
            },
            {
                "role": "user",
                "content": "Explain PM-KISAN in simple words for a farmer."
            }
        ],
        temperature=0.2,
        max_tokens=300
    )

    print("\n================================")
    print("✅ GROQ SUCCESS")
    print("================================")

    print(response.choices[0].message.content)

except Exception as e:

    print("\n❌ GROQ ERROR")
    print(type(e).__name__)
    print(e)