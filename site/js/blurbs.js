// Page copy per application: what the hive, bees and focus are, and where the
// positive and negative feedback loops live.
export default {
  forage: {
    lede: 'Bees leave the hive, find hidden flower patches and carry nectar home. Patches deplete, so the colony has to keep finding new ones.',
    roles: [
      ['Hive', 'a fixed nest; its store fills with deliveries and drains over time'],
      ['Bees', '24 foragers; sense flowers within 5 m, remember the last patch they used'],
      ['Focus', 'five hidden flower patches, 30 loads each'],
      ['+ feedback', 'laden bees lay pheromone; searching bees can climb its gradient'],
      ['− feedback', 'pheromone evaporates, flowers deplete, the hive store decays'],
    ],
    score: 'Time-averaged fraction of all nectar delivered, so finishing earlier scores higher.',
  },
  rescue: {
    lede: 'Victims are scattered across a 150 m field and each needs three bees to carry it. A bee that finds one holds on and broadcasts a beacon. Bees have batteries and must fly home before they run out.',
    roles: [
      ['Hive', 'the base, where victims are brought and bees recharge'],
      ['Bees', '15 drones with 650-step batteries and 4 m sensors'],
      ['Focus', 'eight victims, 15–70 m out'],
      ['+ feedback', 'beacons recruit bees to a found victim'],
      ['− feedback', 'a lone holder gives up after an evolved patience; battery limits'],
    ],
    score: 'Each rescue scores 0.5, plus up to 0.5 more the sooner it happens. The total is divided by the number of victims.',
  },
  relay: {
    lede: 'The ansible. The hive sits at a mine entrance. An operator walks deep into the tunnels, where radio needs both range and line of sight. The bees have to string themselves into a relay chain that bends around corners and follows the operator.',
    roles: [
      ['Hive', 'the base station at the entrance'],
      ['Bees', '14 relay drones, 12 m radio range, blocked by rock'],
      ['Focus', 'a person or vehicle moving between deep work faces'],
      ['+ feedback', 'the chain tip is pulled toward the operator, extending the chain'],
      ['− feedback', 'stretched links pull a bee back toward its parent'],
    ],
    score: 'Uptime: the fraction of time the operator has a multi-hop link back to the hive.',
  },
  escort: {
    lede: 'Protect the president. The hive is a person who has to walk to a destination while threats close in from every side, sometimes in packs. Threats are faster than the person, and the bees stop them by body-blocking. The hive moves too: its walking speed and how hard it swerves from threats the bees report are genes that evolve along with the bees.',
    roles: [
      ['Hive', 'the principal; walks to the destination, swerves from reported threats'],
      ['Bees', '12 guards; 14 m sensors; a guard is stunned briefly after a block'],
      ['Focus', 'the destination (where the hive is going), and the threats'],
      ['+ feedback', 'reports pull the hive away; alerts pull bees toward the threat'],
      ['− feedback', 'the guard-radius spring pulls bees back into formation'],
    ],
    score: 'Progress to the destination, plus a bonus for arriving early, minus 0.15 per breach.',
  },
  caretaker: {
    lede: 'Caretaker = forage + ansible with an agent as the focus. A miner works deep in the tunnels. The colony has to keep a radio link to the miner and also ferry supplies from the hive. No bee is told which job to do. Each one switches roles through evolved response thresholds.',
    roles: [
      ['Hive', 'base station and supply depot at the entrance'],
      ['Bees', '16 drones; each can relay or ferry'],
      ['Focus', 'the miner: moves between faces, uses up supplies'],
      ['+ feedback', 'low supplies or a broken link raise the stimulus that recruits bees to that job'],
      ['− feedback', 'once the job is covered the stimulus falls and bees drift back'],
    ],
    score: 'Half link uptime, half the miner’s average supply level.',
  },
};
