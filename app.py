from flask import Flask , render_template, jsonify, request
import random
import time
import uuid

app = Flask(__name__)

# In-memory storage for active games and user balances
active_games = {}
user_balances = {'player': 1000}  # Default starting balance for demonstration
active_bets = {}

@app.route('/')
def index():
    """Serve the main game page"""
    return render_template('index.html', balance=user_balances['player'])

@app.route('/api/game/start', methods=['POST'])
def start_game():
    """Start a new game round"""
    # Generate a crash point (the multiplier at which the plane will crash)
    # Using a random value between 1.00 and 10.00 for simplicity
    # Real games use more complex algorithms to ensure fairness
    crash_point = round(random.uniform(1.0, 10.0), 2)
    
    # 10% chance of early crash (between 1.00 and 1.50)
    if random.random() < 0.1:
        crash_point = round(random.uniform(1.0, 1.5), 2)
    
    game_id = str(uuid.uuid4())
    active_games[game_id] = {
        'crash_point': crash_point,
        'start_time': time.time(),
        'status': 'active'
    }
    
    return jsonify({
        'status': 'success',
        'game_id': game_id
    })

@app.route('/api/game/status/<game_id>')
def game_status(game_id):
    """Get the current status of a game"""
    if game_id not in active_games:
        return jsonify({'status': 'error', 'message': 'Game not found'}), 404
    
    game = active_games[game_id]
    return jsonify({
        'status': 'success',
        'game': game
    })

@app.route('/api/bet/place', methods=['POST'])
def place_bet():
    """Place a bet on the current game"""
    data = request.json
    user_id = 'player'  # Using a fixed user for simplicity
    game_id = data.get('game_id')
    amount = float(data.get('amount', 0))
    
    # Validate the bet
    if game_id not in active_games:
        return jsonify({'status': 'error', 'message': 'Game not found'}), 404
    
    if amount <= 0:
        return jsonify({'status': 'error', 'message': 'Invalid bet amount'}), 400
    
    if user_balances[user_id] < amount:
        return jsonify({'status': 'error', 'message': 'Insufficient balance'}), 400
    
    # Place the bet
    bet_id = str(uuid.uuid4())
    active_bets[bet_id] = {
        'user_id': user_id,
        'game_id': game_id,
        'amount': amount,
        'status': 'active'
    }
    
    # Deduct from balance
    user_balances[user_id] -= amount
    
    return jsonify({
        'status': 'success',
        'bet_id': bet_id,
        'balance': user_balances[user_id]
    })

@app.route('/api/bet/cashout', methods=['POST'])
def cashout():
    """Cash out a bet at the current multiplier"""
    data = request.json
    bet_id = data.get('bet_id')
    multiplier = float(data.get('multiplier', 1.0))
    
    if bet_id not in active_bets:
        return jsonify({'status': 'error', 'message': 'Bet not found'}), 404
    
    bet = active_bets[bet_id]
    game_id = bet['game_id']
    
    if game_id not in active_games:
        return jsonify({'status': 'error', 'message': 'Game not found'}), 404
    
    game = active_games[game_id]
    
    # Ensure the multiplier is valid (less than crash point)
    if multiplier > game['crash_point']:
        return jsonify({'status': 'error', 'message': 'Cashout failed - plane already crashed'}), 400
    
    # Calculate winnings
    user_id = bet['user_id']
    winnings = bet['amount'] * multiplier
    
    # Update balance and bet status
    user_balances[user_id] += winnings
    bet['status'] = 'cashed_out'
    bet['cashout_multiplier'] = multiplier
    bet['winnings'] = winnings
    
    return jsonify({
        'status': 'success',
        'winnings': winnings,
        'balance': user_balances[user_id]
    })

@app.route('/api/balance')
def get_balance():
    """Get the current user balance"""
    return jsonify({
        'status': 'success',
        'balance': user_balances['player']
    })

@app.route('/api/reset_balance', methods=['POST'])
def reset_balance():
    """Reset the user balance (for demo purposes)"""
    user_balances['player'] = 1000
    return jsonify({
        'status': 'success',
        'balance': user_balances['player']
    })

if __name__ == '__main__':
    app.run(debug=True)