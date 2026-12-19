'use strict';

(function () {
  // Each row follows the campaign's level order. The rooftop bout has its own ending.
  var stories = {
    prologue: [
      'The ramp went down and Trent fell into the surf. His dispatch soaked through before it reached the shore. The men on the ridge waited for orders until the shelling reached them.',
      'Trent went under on the flats. The tide rolled his dispatch back toward the ships, its ink already gone. The men beyond the wire never learned that help was coming.',
      'Trent fell just short of the breach. A lamp burned in the shelter for a messenger who never came. By morning the men inside had torn the map into strips to keep it alight.'
    ],
    night: [
      'Trent went down with the broken dispatch still in his coat. The first operator held the receiver to his ear until the line went dead. Below him, the bombers crossed the valley unchallenged.',
      'Trent fell between the relay posts. The operators kept their lanterns burning for him until the storm put them out. By dawn, no one at the workshop knew where the fires had started.',
      'Trent disappeared into the final blackout. The hangar crew waited at the doors as the runway vanished under the snow. They never got the sleigh into the air.'
    ],
    frost: [
      'The sleigh broke apart in the searchlights. The scouts kept their course and marked the workshop for the bombers. No one on the ground had time to get the children out.',
      'Trent fell through the clouds as the bombers reached the roofs. The workers fled into the stairwell, but the blast sealed the door. One by one, the lit windows below went black.',
      'The sleigh fell into the snow beyond the workshop. Santa’s last broadcast dissolved into static. The operator kept his headphones on until the fire reached the room.'
    ],
    rail: [
      'The handcar left the rails at the siding and vanished into a drift. The signal flags froze unread in the wind. The crew behind Trent took the wrong line and never came back.',
      'The handcar broke apart in the cutting. The guards at the freight yard heard the crash and doubled the watch on Rudolph. By dawn, they had moved him out of sight.',
      'Trent went off the spur before he reached the loading lantern. Buddy’s freight sat untouched as snow covered his name on the crate. The next train took it deeper into enemy territory.'
    ],
    yard: [
      'The inspectors took Trent at the freight gate. The records stayed under the wagons, and Buddy’s name never left the manifest. Mack waited by the tracks until the yard went dark.',
      'The inspectors dragged Trent away before he reached the mail hatch. The dispatches stayed in the yard, soaked through with sleet. By morning, there was no one left who knew where Buddy had gone.',
      'The guards slammed the stable gate before Rudolph could follow Trent. Rudolph lifted his head once when he heard the latch. The red light behind the slats went out before morning.'
    ],
    tower: [
      'The last inspection train tore through the wrong points. The railway workers set their lamps along the wreck and called into the snow. No one answered from the carriages.',
      'The wrong switches sent the trains back into the storm. Trent kept the depot marked on the board long after the line went quiet. Buddy waited at the other end for a train that never came.',
      'The rescue train never made it out of the spur. The crew had kept a seat clear for Buddy beside the stove. By morning the stove was cold and snow had blown in through the broken window.'
    ],
    shelf: [
      'The guards put Buddy back in the cell and threw the bolt. His ribbon kit stayed on the bench close enough for him to see it. He watched the rescue train’s light pass the window without stopping.',
      'Buddy fell before he could get the orders to the radio. The operator on the Allied end held the frequency open all night. Only the hiss of the empty band came back.',
      'The shutters came down before Buddy could escape the sorting annex. The guards swept the bays and sealed the way out. At the rendezvous, Trent kept looking down the road until there was no light left to see by.'
    ],
    wire: [
      'Trent fell before he reached the listening desk. The dispatch that named Rudolph’s captors stayed wedged beneath it. By the time anyone found the desk, the cell had been emptied.',
      'Trent went down in the corridor just short of the green door. His light flickered across the lock as boots came down the passage. No one on the other side ever heard him knock.',
      'Trent never reached Rudolph’s cell with the key. Rudolph stirred whenever footsteps passed, still listening for him. As the lamp went out he heard the guards coming back.'
    ],
    camp: [
      'Santa fell in the passage with the brass key in his hand. The gate stayed locked while his friends called through the fence. By morning the key was frozen to the stones.',
      'Santa went down between the guard lamps. The last breach in the fence closed as the patrols came running. Buddy watched from the snow until he could no longer see the red coat.',
      'Santa fell within sight of the wreath gate. Rudolph waited outside it with his head bowed against the wind. When the light went out, Buddy finally took him by the reins.'
    ],
    wrap: [
      'The sorting belt stopped with the last crates still waiting. The torn boxes lay open under the workshop lights. The children whose names were on them woke to nothing under the tree.',
      'The wrapping line fell silent with gifts still moving down the belt. The last worker stayed to tie a bow around a box that would never leave. Outside, the sleigh bells rang once and fell quiet.',
      'The loading bay went dark before the last gift made it aboard. The presents sat in rows while snow drifted under the doors. By morning, the ribbons were frozen to the floor.'
    ],
    chimney: [
      'Trent fell from the eaves into the dark below. His lantern kept burning up on the ledge. The sleigh crew watched for him until the flame went out.',
      'Trent missed the ridge and vanished between the houses. One flag kept flying over the empty walkway. By dawn the snow had buried the trail he had marked.',
      'Trent went down between the last roofs while the bombers crossed overhead. The sleigh’s light stayed on for him through the raid. When morning came, there was no one left on the roof to take the reins.'
    ],
    final: [
      'Trent fell in the snow beside the sleigh. The last guard kept watch while its lantern burned down. Across the world, children woke and listened for bells that never came.'
    ]
  };
  var workshopLoss = [
    'The last scout gave away the workshop’s position. The bombers followed its signal through the snow. The workers reached the cellar door a moment after it had buckled shut.',
    'The last bomber broke through and struck the workshop. Trent circled over the roof, waiting for someone to come out. By dawn, only smoke rose from the doors.'
  ];

  window.TrentGameOver = function (chapter, level, reason) {
    return reason === 'workshop' ? workshopLoss[level] : stories[chapter][level];
  };
}());
