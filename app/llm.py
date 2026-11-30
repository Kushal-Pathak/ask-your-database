import os
from pathlib import Path

from dotenv import load_dotenv
from anthropic import Anthropic


load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def generate_structured(
    instructions,
    user_input,
    output_model
):
    client = Anthropic(
        timeout=60.0,
        max_retries=0
    )

    response = client.messages.parse(
        model=os.environ["ANTHROPIC_MODEL"],
        max_tokens=4096,
        system=instructions,
        messages=[
            {
                "role": "user",
                "content": user_input
            }
        ],
        output_format=output_model
    )

    if (
        response.stop_reason != "end_turn"
        or response.parsed_output is None
    ):
        raise RuntimeError(
            "LLM did not return a valid structured response"
        )

    return response.parsed_output