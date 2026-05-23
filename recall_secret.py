import os
import sys

# Add project root and memory-stack to sys.path
project_root = r'C:\PROJECTS\Loom-Dev\CanonClaw'
memory_stack_path = os.path.join(project_root, 'memory-stack')
sys.path.append(memory_stack_path)

from src.memory.manager import MemoryManager

def recall():
    print("Initializing MemoryManager...")
    # Point to the services running locally (assumed to be mapped to localhost)
    mgr = MemoryManager(
        qdrant_url="http://localhost:6333",
        redis_url="redis://localhost:6379",
        collection='verification_vault'
    )
    
    query = 'Antonio Project secret code'
    print(f"Searching for '{query}'...")
    results = mgr.search(query, limit=1)
    
    if results:
        print("\n--- REVEALED SECRET CODE ---")
        print(results[0]['payload']['text'])
        print("----------------------------\n")
        sys.exit(0)
    else:
        print("❌ FAILURE: Secret code not found.")
        sys.exit(1)

if __name__ == '__main__':
    recall()
